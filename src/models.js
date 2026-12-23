import { db } from './shared.js';
import { modelBucket, isStoredModel, inspectGlb } from './glb.js';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const clay = (color) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
const tau = Math.PI * 2;
export function radiusAt(t, a, kind = 'marea') {
  if (kind === 'cuenco')
    return (
      (0.43 + 0.94 * Math.sin(t * 1.28)) *
      (1 + 0.035 * Math.cos(30 * a - t * 2))
    );
  if (kind === 'pino') {
    const layer = Math.min(3, Math.floor(t * 4));
    const p = t * 4 - layer;
    return (
      Math.max(
        0.014,
        (1 - t + 0.075) * (1 - 0.68 * p) + 0.04 * Math.sin(Math.PI * p),
      ) *
      (1 + 0.085 * Math.cos(a * 12 - t * 3))
    );
  }
  const belly =
    0.62 +
    0.55 * Math.sin(Math.PI * Math.pow(t, 0.86)) -
    0.1 * t +
    0.16 * Math.pow(t, 8);
  return (
    belly * (1 + 0.1 * Math.cos(22 * a - 21 * t)) +
    0.003 * Math.cos(t * tau * 140)
  );
}
export function vessel(kind = 'marea', color = '#36c6af') {
  // Sample each of the bowl's 30 pleats evenly. Keep the base at 6/280 of its height.
  const slices = kind === 'cuenco' ? 600 : 288,
    stacks = kind === 'cuenco' ? 140 : 280,
    floor = kind === 'cuenco' ? 3 : 6,
    height = kind === 'cuenco' ? 0.95 : kind === 'pino' ? 2.55 : 2.5;
  const positions = [],
    indices = [];
  // Inner and outer profiles meet around the lip and sit on a closed base.
  const rings = [];
  rings.push([0, 0.001]);
  for (let y = 0; y <= stacks; y++) rings.push([y / stacks, 1]);
  if (kind === 'pino') rings.push([1, 0.001]);
  else {
    for (let y = stacks; y >= floor; y--) rings.push([y / stacks, 0.93]);
    rings.push([floor / stacks, 0.001]);
  }
  for (let k = 0; k < rings.length; k++) {
    const [t, m] = rings[k];
    for (let i = 0; i < slices; i++) {
      const a = (i * tau) / slices,
        r = radiusAt(t, a, kind) * m;
      positions.push(r * Math.cos(a), t * height, r * Math.sin(a));
      if (k === 0) continue;
      const b = (k - 1) * slices + i,
        c = (k - 1) * slices + ((i + 1) % slices);
      indices.push(b, b + slices, c, c, b + slices, c + slices);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, clay(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
export async function loadPiece(id) {
  if (isStoredModel(id)) {
    const { data } = db.storage.from(modelBucket).getPublicUrl(id);
    const response = await fetch(data.publicUrl, { credentials: 'omit' });
    if (!response.ok) throw new Error('No se pudo cargar el modelo.');
    const bytes = await response.arrayBuffer();
    inspectGlb(bytes);
    const { scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes, '');
    const box = new THREE.Box3().setFromObject(scene, true),
      size = box.getSize(new THREE.Vector3()),
      center = box.getCenter(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(extent) || extent <= 0)
      throw new Error('El modelo no contiene geometría visible.');
    const group = new THREE.Group();
    group.add(scene);
    scene.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    group.scale.setScalar(2.85 / extent);
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return group;
  }
  if (['marea', 'pino', 'cuenco'].includes(id)) return vessel(id, '#e4dcc9');
  if (
    ![
      'dragon-cristal',
      'dragon-obsidiana',
      'dragon-antiguo',
      'calavera',
      'esfinge',
    ].includes(id) &&
    !/^coleccion\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
  )
    throw new Error('Modelo no disponible');
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('/modelos/' + id + '.glb');
  const material = clay('#e2d9c6');
  material.roughness = 0.55;
  scene.traverse((o) => {
    if (o.isMesh) {
      o.material = material.clone();
      o.material.vertexColors = o.geometry.hasAttribute('color');
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return scene;
}
export function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x5b5b65, 1.1));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.35);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.007;
  key.shadow.radius = 4;
  key.shadow.blurSamples = 8;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe9f7ff, 1.7);
  fill.position.set(4, 4, -4);
  scene.add(fill);
}
