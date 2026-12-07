export const modelBucket = 'modelos-catalogo';
export const isStoredModel = (path) =>
  typeof path === 'string' && /^modelos\/[a-f\d-]{36}\.glb$/.test(path);

export function inspectGlb(buffer) {
  const data = new DataView(buffer);
  if (
    buffer.byteLength < 20 ||
    data.getUint32(0, true) !== 0x46546c67 ||
    data.getUint32(4, true) !== 2 ||
    data.getUint32(8, true) !== buffer.byteLength ||
    data.getUint32(16, true) !== 0x4e4f534a
  )
    throw new Error('Exporta el modelo como archivo GLB 2.0.');
  const jsonBytes = data.getUint32(12, true);
  if (jsonBytes > buffer.byteLength - 20)
    throw new Error('El archivo GLB está incompleto.');
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, jsonBytes)),
  );
  if (!json.meshes?.length)
    throw new Error('El archivo no contiene una malla 3D.');
  if (
    [...(json.buffers || []), ...(json.images || [])].some(
      (r) => r.uri && !r.uri.startsWith('data:'),
    )
  )
    throw new Error(
      'Exporta el GLB con todas sus texturas y mallas incrustadas.',
    );
}
