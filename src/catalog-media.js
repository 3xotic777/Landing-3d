import { isSetList } from './sets.js';
import { imageUrl, whatsapp } from './catalog-data.js';
import { designFor, formatCOP, initialFinish, quoteFor, white } from './finishes.js';
import { saleLabel, saleDate } from './pricing.js';
import { fileFor } from './purchase.js';
import { collectionCopy } from './collections.js';
import { collectionPanorama, portraitOf, portraitUrl } from './portraits.js';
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

// Pieces belong to this section and stay in catalog order, even when a different
// piece is featured on the wall. Only automatic covers use a group portrait.
export function sectionPoster(section, pieces, { previewSrc } = {}) {
  const upload = previewSrc || imageUrl(section.cover_path);
  const selected = section.cover_piece_id && pieces.find(p =>
    p.id === section.cover_piece_id && p.section_id === section.id);
  const original = pieces.find(portraitOf);
  const portrait = original && portraitOf(original);
  const cover = selected || original || pieces[0];
  const custom = Boolean(upload || selected);
  if (!custom && isSetList(section, pieces) && [2, 3].includes(pieces.length)) {
    const trio = pieces.length === 3;
    const file = trio ? '/media/colecciones-cine' : '/media/colecciones-taller';
    return {
      src: file + '.webp', art: 'sets', custom,
      panorama: { src: file + '-amplia.webp', media: '(min-width: 721px)' },
      caption: section.card_caption?.trim() || (trio ? 'Alien vs. Predator, Hogwarts y Pequeños guerreros' : 'Hogwarts y Pequeños guerreros'),
      alt: section.cover_alt?.trim() || (trio ? 'Alien vs. Predator, Hogwarts y Pequeños guerreros' : 'El castillo de Hogwarts junto a figuras de Pequeños guerreros'),
      edited: Boolean(section.card_title?.trim() || section.card_caption?.trim()),
    };
  }
  const panorama = custom ? null : collectionPanorama(portrait, pieces);
  const group = !custom && portrait === 'llaveritos' ? 'Nombres y animalitos' : panorama?.caption;
  const caption = upload ? '' : group || cover?.title || '';
  const alt = upload ? collectionCopy(section).card : cover ? imageAlt(cover) : '';
  return {
    src: upload || (cover ? posterImage(cover, selected ? null : portrait) : ''),
    alt: section.cover_alt?.trim() || alt,
    art: portrait || (custom ? 'custom' : cover ? 'photo' : 'empty'),
    panorama,
    caption: section.card_caption?.trim() || caption,
    custom,
    edited: custom || Boolean(section.card_title?.trim() || section.card_caption?.trim()),
  };
}

export function initialQuote(piece) {
  return quoteFor(piece, initialFinish(designFor(piece), piece));
}

export function assemblyGuide(piece) {
  return piece?.model === 'giro/repisa-junco' ? '/guias/repisa-junco.html' : null;
}

// Only the standard one-metre shelf has a checkout price.
export function sizeInquiry(piece) {
  if (piece?.model !== 'giro/repisa-junco') return null;
  const link = new URL(whatsapp);
  link.searchParams.set('text', 'Hola, quisiera cotizar la repisa Junco para mi escritorio. El largo que necesito es de ___ cm.');
  return link.href;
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
