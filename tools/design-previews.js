// Run from the project root after updating a design or its turntable.
// Render the exact default frame of already published assets without opening a browser.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import designs from '../src/piece-designs.json' with { type: 'json' };
import { openingFrame } from '../src/turntable.js';
import { applyPhotoDesign } from '../src/photo-design.js';

async function renderPhoto(key, design) {
  const { data: mask, info } = await sharp('public/disenos/' + key + '-regions.png')
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const pixels = await sharp('public/media/' + key + '.webp')
    .resize(width, height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  applyPhotoDesign(new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.length), mask, design);
  return sharp(pixels, { raw: { width, height, channels: 4 } });
}

async function renderTurntable(key) {
  const sheet = sharp('public/disenos/' + key + '.webp');
  const { width: w, height: h } = await sheet.metadata();
  const width = w / 6, height = h / 4;
  const frame = openingFrame('giro/' + key);
  return sheet.extract({ top: Math.floor(frame / 6) * height, left: (frame % 6) * width, width, height });
}

// A separately rendered color portrait can accompany an unpainted gallery image.
// Keep the original studio shot instead of extracting a smaller transparent frame.
const studioCovers = new Map([
  ['xenomorfo', 'xenomorfo-blanco'],
  ['predator', 'predator-blanco'],
  ['2b-nier-automata', '2b-nier-automata-blanco'],
  ['angel-del-ocaso', 'angel-del-ocaso-blanco'],
  ['aurea-angel-biomecanico', 'aurea-angel-biomecanico-blanco'],
  ['nacar-reina-biomecanica', 'nacar-reina-biomecanica-blanco'],
  ['arquera-elfa', 'arquera-elfa'],
  ['calavera-con-audifonos', 'calavera-con-audifonos'],
  ['figura-anime', 'figura-anime'],
  ['frieren', 'frieren'],
  ['gato-mago', 'gato-mago'],
  ['goku-namek', 'goku-namek'],
  ['vecna', 'vecna'],
]);
const previews = {};
for (const [key, design] of Object.entries(designs)) {
  if (design.defaultDesign) continue;
  const path = '/media/' + key + '-diseno.webp';
  if (studioCovers.has(key) || design.photo === 'studio') {
    // The studio simulation is the original asset. Never repaint or re-encode it.
    await sharp('public' + path).metadata();
  } else {
    const frame = design.photo ? await renderPhoto(key, design) : await renderTurntable(key);
    await frame.webp({ quality: 94, alphaQuality: 100 }).toFile('public' + path);
  }
  const source = studioCovers.get(key) ?? (key === 'joyero-sardinas' ? 'sardinas' : key);
  previews['/media/' + source + '.webp'] = path;
}
await writeFile('src/design-previews.json', JSON.stringify(previews, null, 2) + '\n');
console.log(Object.keys(previews).length, 'vistas de diseño');
