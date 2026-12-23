const previews = new Map();

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

// The region image is registered to this exact workshop photograph. Index zero
// preserves the surroundings; the four other values identify filament areas.
async function renderPhoto(design) {
  // A finished studio simulation already includes the complete four-color design.
  if (design.photo === 'studio') {
    const url = '/media/' + design.key + '-diseno.webp';
    await loadImage(url);
    return url;
  }
  const [photo, regions] = await Promise.all([
    loadImage('/media/' + design.key + '.webp'),
    loadImage('/disenos/' + design.key + '-regions.png'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = regions.naturalWidth;
  canvas.height = regions.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(regions, 0, 0);
  const ids = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyPhotoDesign(image.data, ids, design);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL('image/webp', .95);
}

// The static catalog previews and the browser use the same registered regions.
export function applyPhotoDesign(pixels, ids, design) {
  const palette = design.inks.map(([, hex]) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)));
  for (let i = 0; i < pixels.length; i += 4) {
    const ink = palette[ids[i] - 1];
    if (!ink) continue;
    const light = Math.min(1.12, Math.max(.28,
      (.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 221));
    for (let ch = 0; ch < 3; ch++) pixels[i + ch] = ink[ch] * light;
  }
}

export function photoDesign(design) {
  if (!previews.has(design.key)) {
    previews.set(design.key, renderPhoto(design).catch((error) => {
      previews.delete(design.key);
      throw error;
    }));
  }
  return previews.get(design.key);
}
