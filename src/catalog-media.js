import { imageUrl } from './catalog-data.js';
import { designFor, formatCOP, initialFinish, quoteFor, white } from './finishes.js';
import { saleLabel, saleDate } from './pricing.js';
import { fileFor } from './purchase.js';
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
  // Spider-Man's product image already has a transparent background.
  if (art === 'personajes') return src;
  return art && src === imageUrl(cover.images[0]) ? portraitUrl(art) : src;
}

export function initialQuote(piece) {
  return quoteFor(piece, initialFinish(designFor(piece), piece));
}

export function tileInfo(piece) {
  const src = coverImage(piece);
  const quote = initialQuote(piece);
  let badge = quote.promotion ? saleLabel(quote.promotion) : '';
  if (!badge && piece.promotions?.length) {
    if (quote.variant !== 'single' && quoteFor(piece, white()).promotion)
      badge = designFor(piece)?.whiteBaseOnly ? 'Oferta en blanco' : 'Oferta un color';
    else if (fileFor(piece)?.promotion) badge = 'Oferta archivo';
  }
  return { src, alt: imageAlt(piece, src), price: quote.amount, badge };
}

export function saleInfo({ promotion, regularPrice }) {
  if (!promotion) return;
  return {
    label: saleLabel(promotion), before: formatCOP(regularPrice),
    until: promotion.ends_on ? 'Hasta el ' + saleDate(promotion.ends_on) : '',
  };
}

export function alternateSale(piece, finish) {
  if (!piece.promotions?.length || !finish.design) return '';
  const single = quoteFor(piece, white());
  if (!single.promotion || quoteFor(piece, finish).promotion) return '';
  return (finish.design.whiteBaseOnly ? 'En blanco' : 'Un color') + ' en oferta por ' + single.amount;
}
