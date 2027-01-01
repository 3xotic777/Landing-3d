import { setFor, setPhoto } from './sets.js';
import './cart-view.css';
import { el, imageUrl } from './shared.js';
import { coverImage } from './catalog-media.js';
import { colors, pieceKey } from './finishes.js';
import { filamentSheet, orderThumbnail } from './turntable.js';
import { siestaImage } from './siesta.js';
import { cartLabel, isFile } from './cart.js';

const ink = name => colors.find(([key]) => key === name)[1];
const previews = new Map();
export function cartImage(line, piece) {
  const image = el('img', line.number ? 'animal' : 'piece');
  image.alt = '';
  image.loading = 'lazy';
  if (setFor(piece)) {
    image.src = imageUrl(setPhoto(piece, piece.images[0], line.variant === 'single', true));
    return image;
  }
  image.src = line.number ? siestaImage(line.number, line.fixed, line.white)
    : line.colors ? imageUrl(piece.images[0]) : coverImage(piece);
  if (line.variant === 'name') {
    const key = 'tag:' + line.label;
    if (!previews.has(key)) {
      if (previews.size >= 80) previews.delete(previews.keys().next().value);
      previews.set(key, import('./tag-preview.js').then(m => m.cartTagUrl(line)).catch(() => null));
    }
    previews.get(key).then(url => { if (url) image.src = url; });
  }
  if (line.colors) {
    const sheet = filamentSheet(piece.model) || pieceKey(piece);
    if (sheet && !sheet.endsWith('-portada')) {
      const key = sheet + ':' + line.colors;
      if (!previews.has(key)) {
        if (previews.size >= 80) previews.delete(previews.keys().next().value);
        previews.set(key, orderThumbnail(sheet, line.colors.split(' · ').map(ink)).catch(() => null));
      }
      previews.get(key).then(url => {
        if (!url) return;
        image.src = url;
        image.classList.add('tinted');
      });
    }
  }
  return image;
}

export function cartDetails(line) {
  const label = el('small', 'cart-label');
  if (line.colors) {
    const dots = el('span', 'cart-colors');
    dots.setAttribute('aria-hidden', 'true');
    for (const name of line.colors.split(' · ')) {
      const dot = el('i');
      dot.style.background = ink(name);
      dots.append(dot);
    }
    label.append(dots);
  }
  if (isFile(line)) label.classList.add('is-file');
  label.append(cartLabel(line));
  return label;
}
