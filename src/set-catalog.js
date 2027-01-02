// Shared by the server-rendered pages and live price refreshes.
import { white, designFor, quoteFor } from './finishes.js';
import { setFor, partPhoto } from './sets.js';
import { piecePath } from './catalog-paths.js';
import { coverImage, imageAlt } from './catalog-media.js';

const html = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

export function setPrices(piece) {
  return [quoteFor(piece, white()), quoteFor(piece, { ...white(), design: designFor(piece) })];
}

// Both directions use the live catalog so hidden or moved products never leave a stale link.
export function relatedFigures(piece, pieces, sections) {
  const ids = setFor(piece)?.individual;
  const matches = ids
    ? pieces.filter(p => ids.includes(p.id))
    : pieces.filter(p => setFor(p)?.individual?.includes(piece.id));
  const links = matches.map(p => {
    const section = sections.find(s => s.id === p.section_id);
    if (!section) return '';
    const title = ids ? p.title : 'Ver colección ' + p.title;
    return '<a href="' + html(piecePath(section, p)) + '">' + html(title) + '</a>';
  }).filter(Boolean);
  if (!links.length) return '';
  return (ids ? '<span>Por separado</span>' : '') + links.join('');
}

export function setChooser(section, pieces) {
  return pieces.map((piece, i) => {
    const set = setFor(piece);
    const [blank, painted] = setPrices(piece);
    const price = q => html(q.amount.replace(' COP', ''));
    const [a, b] = painted.delivery.preparation;
    const [c, d] = painted.delivery.transit;
    return `<a class="set-card" href="${html(piecePath(section, piece))}">
      <div class="set-art">
        <span>${html(set.count)}</span>
        <img ${i === 0 ? 'fetchpriority="high"' : 'decoding="async"'} src="${html(coverImage(piece))}" alt="${html(imageAlt(piece))}">
      </div>
      <div class="set-caption">
        <h2>${html(piece.title)}</h2>
        <p>${html(set.summary)}</p>
        <div class="set-costs">
          <span>En blanco<strong>${price(blank)} <small>COP</small></strong></span>
          <span>Pintada a mano<strong>${price(painted)} <small>COP</small></strong></span>
        </div>
        <div class="set-go"><span>Entrega en ${a + c} a ${b + d} días hábiles</span>
          <b>Ver colección <span aria-hidden="true">↗</span></b>
        </div>
      </div>
    </a>`;
  }).join('');
}

export function setInventory(piece, blank = false) {
  const set = setFor(piece);
  if (!set) return '';
  const lists = set.groups.map(([start, group], i) => {
    const end = set.groups[i + 1]?.[0] ?? set.pieces.length;
    const list = set.pieces.slice(start, end).map(([name], j) => {
      const index = start + j;
      const src = partPhoto(piece, index, blank ? '-blanco-mini' : '-mini');
      return `<li><button type="button" data-part="${index}" aria-haspopup="dialog" aria-label="Ver ${html(name)} en detalle">
        <span class="part-art"><img src="${src}" alt="" loading="lazy" decoding="async">
          <span aria-hidden="true">+</span></span>
        <span class="part-name">${html(name)}</span></button></li>`;
    }).join('');
    return (set.groups.length === 1 ? '' : '<h3>' + html(group) + '</h3>') + '<ol class="part-list">' + list + '</ol>';
  }).join('');
  return `<div class="parts-title"><h2>Qué incluye la colección</h2>
    <p>${html(set.count)} en una sola compra. Toca una pieza para ver sus medidas y detalles.</p></div>${lists}`;
}
