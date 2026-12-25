import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { isSiestaNumber } from './siesta.js';

// Each preview contains open exterior skins, without the print model's joints.
// One skin for a fixed charm, three independently posed skins for an articulated one.
function readSkins(buffer, fixed) {
  const raw = unzlibSync(new Uint8Array(buffer));
  const data = new DataView(raw.buffer, raw.byteOffset, raw.length);
  let offset = 0;
  const read16 = () => { offset += 2; return data.getUint16(offset - 2, true); };
  const read32 = () => { offset += 4; return data.getUint32(offset - 4, true); };
  // XYZ and triangle indices are delta-coded per column.
  function triples(n, Type) {
    const out = new Type(n * 3);
    const changes = new Int16Array(raw.buffer, raw.byteOffset + offset, out.length);
    offset += changes.byteLength;
    for (let i = 0; i < out.length; ++i)
      out[i] = changes[i] + (i >= 3 ? out[i - 3] : 0);
    return out;
  }
  const parts = [];
  for (const pivot of fixed ? [0] : [-11.18, 0, 11.18]) {
    const points = read16(), shades = read16();
    const groups = [];
    let length = 0;
    for (let i = 0; i < shades; i++) {
      const color = read32(), count = read32() * 3;
      groups.push({ color, start: length, count });
      length += count;
    }
    const positions = triples(points, Float32Array);
    for (let i = 0; i < positions.length; i++)
      positions[i] = positions[i] / 512 - (i % 3 === 1 ? pivot : 0);
    parts.push({ positions, indices: triples(length / 3, Uint16Array), groups, pivot });
  }
  // Baked contact shading keeps facial relief readable, including in white.
  for (const part of parts) {
    const colors = part.colors = new Float32Array(part.positions.length);
    for (let i = 0; i < colors.length; i += 3) {
      const light = raw[offset++] / 255;
      const tint = 0.1 + 0.9 * light * light;
      colors[i] = colors[i + 1] = tint;
      colors[i + 2] = tint * 0.9 + 0.1;
    }
  }
  if (offset !== raw.length) throw Error('Vista 3D incompleta');
  return parts;
}

function contactShadow() {
  const sheet = document.createElement('canvas');
  sheet.width = 320;
  sheet.height = 448;
  const ctx = sheet.getContext('2d');
  function shade(x, y, rx, ry, intensity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, weight] of [[0, 1], [0.42, 0.8], [0.7, 0.36], [1, 0]])
      gradient.addColorStop(at, 'rgba(42,25,68,' + intensity * weight + ')');
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  shade(170, 213, 147, 218, 0.32);
  shade(160, 330, 84, 88, 0.36);
  shade(163, 230, 98, 76, 0.34);
  shade(160, 122, 80, 80, 0.32);
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(sheet), transparent: true, depthWrite: false, toneMapped: false,
  });
  material.map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(51, 70), material);
  mesh.position.z = -0.12;
  return mesh;
}

function studio(scene, renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const sky = new THREE.HemisphereLight(0xf9f5ff, 0xffe9f5, 1.52);
  sky.position.set(0.1, -0.1, 1);
  scene.add(sky);
  function light(color, intensity, x, y, z) {
    const lamp = new THREE.DirectionalLight(color, intensity);
    lamp.position.set(x, y, z);
    lamp.target.position.set(0, 0, 7);
    scene.add(lamp, lamp.target);
    return lamp;
  }
  const key = light(0xffeddc, 2.24, -36, -49, 76);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.055;
  key.shadow.bias = -0.00022;
  key.shadow.radius = 2.1;
  Object.assign(key.shadow.camera, { top: 32, bottom: -32, left: -32, right: 32, near: 0.3, far: 230 });
  key.shadow.camera.updateProjectionMatrix();
  light(0xd9edff, 1.02, 35, -20, 26);
  light(0xfff1de, 2.1, -19, 55, 41);
  return light(0xfff3ed, 0.44, 0, -37, 9);
}

function gestures(canvas, spin, zoomBy, home, signal) {
  const listen = (event, fn) => canvas.addEventListener(event, fn, { signal });
  const pointers = new Map();
  const point = e => new THREE.Vector2(e.clientX, e.clientY);
  const gap = () => {
    const [a, b] = pointers.values();
    return a.distanceTo(b);
  };
  listen('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, point(e));
  });
  for (const type of ['lostpointercapture', 'pointerup', 'pointercancel'])
    listen(type, e => pointers.delete(e.pointerId));
  listen('pointermove', e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const now = point(e), d = pointers.size === 2 ? gap() : 0;
    pointers.set(e.pointerId, now);
    if (pointers.size === 1) spin(now.x - prev.x, now.y - prev.y);
    else if (d > 10) zoomBy(gap() / d);
  });
  listen('keydown', e => {
    const delta = { ArrowLeft: [-23, 0], ArrowRight: [23, 0], ArrowUp: [0, 19], ArrowDown: [0, -19] }[e.key];
    if (delta) spin(...delta);
    else if (e.key === 'Home') home();
    else if (e.key === '+' || e.key === '=') zoomBy(1.15);
    else if (e.key === '-') zoomBy(0.86);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
}

export async function openSiesta(node, { number, fixed, white, angle = 0, signal, onContextLost }) {
  if (!isSiestaNumber(number)) throw Error('Modelo desconocido');
  const path = '/siesta/' + String(number).padStart(2, '0') + (fixed ? '-f.bin' : '-a.bin');
  const response = await fetch(path, { signal });
  if (!response.ok) throw Error('No se pudo cargar el llavero');
  const bytes = await response.arrayBuffer();
  signal?.throwIfAborted();
  const skins = readSkins(bytes, fixed);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-30, 30, 30, -30, 0.1, 410);
  camera.up.set(0, 0, 1);
  const center = new THREE.Vector3(0, -0.8, 6.35);
  const materials = new Map();
  const parts = [];
  const events = new AbortController();
  let frame = 0, azimuth, elevation, zoom, fill, shadow;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  const observer = new ResizeObserver(resize);

  function close() {
    if (events.signal.aborted) return;
    signal?.removeEventListener('abort', close);
    events.abort();
    cancelAnimationFrame(frame);
    observer.disconnect();
    scene.traverse(child => {
      child.geometry?.dispose();
      child.shadow?.dispose();
    });
    for (const material of materials.values()) material.dispose();
    shadow?.material.map.dispose();
    shadow?.material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  function draw() {
    frame = 0;
    const w = node.clientWidth, h = node.clientHeight;
    if (!w || !h || events.signal.aborted) return;
    // Keep the whole charm between the previous/next buttons in its default pose.
    const ratio = w / h;
    const height = Math.max(49, (w < 520 ? 61 : 56) / ratio) / zoom;
    const width = height * ratio;
    Object.assign(camera, { top: height / 2, bottom: -height / 2, right: width / 2, left: -width / 2 });
    const c = Math.cos(elevation);
    camera.position.set(Math.sin(azimuth) * c, -Math.cos(azimuth) * c, Math.sin(elevation));
    camera.position.multiplyScalar(162).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    shadow.material.opacity = Math.min(1, elevation * 3.3);
    fill.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  function paint() {
    if (!frame && !events.signal.aborted) frame = requestAnimationFrame(draw);
  }
  function resize() {
    if (events.signal.aborted || !node.clientWidth || !node.clientHeight) return;
    renderer.setSize(node.clientWidth, node.clientHeight, false);
    paint();
  }
  function single(active) {
    for (const [hex, material] of materials) material.color.set(active ? 0xfbf7f3 : hex);
    paint();
  }
  function pose(degrees) {
    if (fixed) return;
    const radians = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(degrees, -14, 14));
    parts[0].rotation.z = radians;
    parts[2].rotation.z = -radians;
    paint();
  }
  function spin(dx, dy) {
    azimuth -= dx * 0.0105;
    elevation = THREE.MathUtils.clamp(elevation + dy * 0.009, 0.015, 1.566);
    paint();
  }
  function zoomBy(factor) {
    zoom = THREE.MathUtils.clamp(zoom * factor, 0.66, 2.2);
    paint();
  }
  function home() {
    azimuth = 0.56;
    elevation = 0.612;
    zoom = 1;
    paint();
  }

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    fill = studio(scene, renderer);
    shadow = contactShadow();
    scene.add(shadow);
    for (const { positions, indices, groups, pivot, colors } of skins) {
      const indexed = new THREE.BufferGeometry();
      indexed.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      indexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      indexed.setIndex(new THREE.BufferAttribute(indices, 1));
      const geometry = toCreasedNormals(indexed, 0.67);
      indexed.dispose();
      const palette = groups.map(({ color, start, count }, idx) => {
        geometry.addGroup(start, count, idx);
        if (!materials.has(color))
          materials.set(color, new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.445, metalness: 0.006 }));
        return materials.get(color);
      });
      const part = new THREE.Mesh(geometry, palette);
      part.position.y = pivot;
      part.castShadow = part.receiveShadow = true;
      scene.add(part);
      parts.push(part);
    }
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Llavero 3D. Arrastra o usa las flechas para girar. Usa más y menos para ajustar el tamaño.');
    Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    canvas.addEventListener('webglcontextlost', () => {
      close();
      onContextLost?.();
    }, { signal: events.signal });
    gestures(canvas, spin, zoomBy, home, events.signal);
    signal?.addEventListener('abort', close, { once: true });
    node.append(canvas);
    observer.observe(node);
    home();
    single(white);
    pose(angle);
    resize();
    cancelAnimationFrame(frame);
    draw();
    return { close, pose, single, zoomBy, home };
  } catch (error) {
    close();
    throw error;
  }
}
