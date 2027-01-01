import { setSection } from './sets.js';
import { el, icon } from './shared.js';
import { sectionPath } from './catalog-paths.js';
import { collectionCopy } from './collections.js';
import { sectionPoster } from './catalog-media.js';

export const pieceCount = n => n + (n === 1 ? ' pieza' : ' piezas');

export function collectionPoster(section, pieces, options) {
  const card = el('a', 'collection-poster');
  const label = collectionCopy(section).card;
  const poster = sectionPoster(section, pieces, options);
  card.href = sectionPath(section);
  const count = section.id === setSection ? pieces.length + (pieces.length === 1 ? ' conjunto' : ' conjuntos')
    : pieceCount(pieces.length);
  card.setAttribute('aria-label', label + ', ' + count);
  card.dataset.art = poster.art;
  card.toggleAttribute('data-edited', poster.edited);
  if (poster.src) {
    const art = el('img', 'poster-art');
    art.src = poster.src;
    art.loading = 'lazy';
    art.decoding = 'async';
    art.alt = poster.alt;
    if (poster.panorama) {
      const picture = el('picture');
      const source = el('source');
      source.media = poster.panorama.media;
      source.srcset = poster.panorama.src;
      picture.append(source, art);
      card.append(picture);
    } else card.append(art);
  }
  const top = el('div', 'poster-top');
  top.append(el('span', 'poster-count', count));
  const arrow = el('span', 'poster-arrow');
  arrow.innerHTML = icon('upRight');
  top.append(arrow);
  const caption = el('div', 'poster-caption');
  caption.append(el('h3', '', label));
  if (poster.caption) caption.append(el('span', 'poster-credit', poster.caption));
  card.append(top, caption);
  return card;
}
