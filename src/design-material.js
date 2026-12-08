import * as THREE from 'three';

const tileSize = 12;

// Each original triangle has its own paint coordinates, including triangles
// that overlap in a front view (eyelids, hair, garments and the back of a piece).
export async function loadPainting(key) {
  const base = '/disenos/' + key;
  const loader = new THREE.ImageLoader();
  const [paint, faces] = await Promise.all([
    loader.loadAsync(base + '-pintura.png'),
    loader.loadAsync(base + '-caras.png'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = faces.width;
  canvas.height = faces.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(faces, 0, 0);
  const ids = ctx.getImageData(0, 0, faces.width, faces.height).data;
  const texture = new THREE.Texture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { ids, texture };
}

export function applyPainting(object, { ids, texture }) {
  const { width, height } = texture.image;
  const columns = width / tileSize;
  let face = 0;
  object.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const original = mesh.geometry;
    const count = (original.index || original.getAttribute('position')).count;
    if ((face + count / 3) * 4 > ids.length) throw new Error('La pintura no coincide con la pieza.');
    const uv = new Float32Array(count * 2);
    const origins = new Float32Array(count * 2);
    for (let i = 0; i < uv.length; i += 6, face++) {
      const offset = face * 4;
      const tile = ids[offset] + 256 * ids[offset + 1] + 65536 * ids[offset + 2];
      const left = (tile % columns) * tileSize + 0.5;
      const top = Math.floor(tile / columns) * tileSize + 0.5;
      if (top >= height) throw new Error('La pintura contiene una cara desconocida.');
      origins[i] = origins[i + 2] = origins[i + 4] = left / width;
      origins[i + 1] = origins[i + 3] = origins[i + 5] = top / height;
      uv[i + 2] = 1;
      uv[i + 5] = 1;
    }
    if (original.index) {
      mesh.geometry = original.toNonIndexed();
      original.dispose();
    }
    mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.geometry.setAttribute('paintOrigin', new THREE.BufferAttribute(origins, 2));
  });
}

// MSAA can evaluate a varying just outside a tiny silhouette triangle. Clamp
// barycentric UVs before sampling so its neighbour's pigments can never bleed in.
export function samplePainting(shader, texture) {
  shader.uniforms.paintSpan = {
    value: new THREE.Vector2((tileSize - 1) / texture.image.width, (tileSize - 1) / texture.image.height),
  };
  shader.vertexShader = 'attribute vec2 paintOrigin; varying vec2 tileOrigin;\n' +
    shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n tileOrigin = paintOrigin;');
  shader.fragmentShader = 'varying vec2 tileOrigin; uniform vec2 paintSpan;\n' +
    shader.fragmentShader.replace('#include <map_fragment>', `vec2 weights = clamp(vMapUv, 0.0, 1.0);
      weights /= max(1.0, weights.x + weights.y);
      diffuseColor *= texture2D(map, tileOrigin + weights * paintSpan);`);
}
