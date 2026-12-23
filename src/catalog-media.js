import { imageUrl } from './catalog-data.js';
import { designFor, initialFinish, quoteFor } from './finishes.js';
import { portraitUrl } from './portraits.js';
import previews from './design-previews.json' with { type: 'json' };
import captions from './image-captions.json' with { type: 'json' };

// A replacement uploaded in the panel must take precedence over old local artwork.
export function coverImage(piece, design = designFor(piece)) {
  const original = imageUrl(piece.images[0]);
  const preview = previews[original];
  return design && preview === '/media/' + design.key + '-diseno.webp' ? preview : original;
}

export function imageAlt(piece, path = coverImage(piece)) {
  if (Object.hasOwn(captions, path)) return captions[path];
  const index = piece.images.indexOf(path);
  return [piece.title, index > 0 ? 'vista ' + (index + 1) : 'modelo en 3D'].join(', ');
}

export function posterImage(cover, art) {
  const src = coverImage(cover);
  return art && src === imageUrl(cover.images[0]) ? portraitUrl(art) : src;
}

export function initialQuote(piece) {
  return quoteFor(piece, initialFinish(designFor(piece), piece));
}

export function tileInfo(piece) {
  const src = coverImage(piece);
  return { src, alt: imageAlt(piece, src), price: initialQuote(piece).amount };
}
