import { db, el } from './shared.js';
import { kindLabel } from './review-data.js';
import { piecePath } from './catalog-paths.js';

const $ = id => document.getElementById(id);
const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' });
const pageSize = 20;

export function reviewPanel({ button, explain, conflict }) {
  const filter = $('review-status');
  const notice = $('reviews-notice');
  const list = $('admin-reviews');
  const prev = $('prev-reviews');
  const next = $('next-reviews');
  const tab = document.querySelector('[data-tab="reviews"]');
  let version = 0, badgeVersion = 0, offset = 0, pieces;

  function pendingCount(count) {
    tab.textContent = count ? 'Reseñas (' + count + ')' : 'Reseñas';
  }
  async function refreshBadge() {
    const ticket = ++badgeVersion;
    try {
      const { count, error } = await db.from('catalog_reviews')
        .select('id', { head: true, count: 'exact' }).eq('status', 'pending');
      if (!error && ticket === badgeVersion) pendingCount(count);
    } catch { /* A counter must not block the rest of the panel. */ }
  }
  function clear() {
    ++version;
    list.replaceChildren();
    notice.textContent = '';
    next.hidden = prev.hidden = true;
  }
  async function moderate(row, status, card) {
    const ticket = version;
    const actions = card.querySelectorAll('button');
    actions.forEach(b => b.disabled = true);
    try {
      const result = await db.from('catalog_reviews').update({ status })
        .eq('id', row.id).eq('status', row.status).select('id').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw conflict();
      if (version === ticket) await load(status === 'published' ? 'Reseña publicada.' : 'Reseña oculta.');
    } catch (error) {
      if (version === ticket) notice.textContent = explain(error);
    } finally { actions.forEach(b => b.disabled = false); }
  }

  function entry(row) {
    const card = el('article', 'purchase-row admin-review');
    const piece = pieces.get(row.piece_id);
    const link = el('a', '', piece ? piece.title + ' ↗' : 'Pieza del catálogo');
    if (piece) {
      link.href = piecePath({ slug: piece.sectionSlug }, piece) + '#resenas';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    const stars = el('strong', '', '★'.repeat(row.rating) + '☆'.repeat(5 - row.rating));
    stars.setAttribute('aria-label', row.rating + ' de 5');
    const by = el('p', '', [row.author, kindLabel(row.kind), date.format(new Date(row.created_at))].join(' · '));
    const actions = el('div', 'row-actions');
    if (row.status !== 'published') actions.append(button('Publicar', () => moderate(row, 'published', card)));
    if (row.status !== 'hidden') actions.append(button('Ocultar', () => moderate(row, 'hidden', card)));
    card.append(link, stars, by, el('p', 'review-body', row.body), actions);
    return card;
  }

  async function load(message = '') {
    clear();
    const ticket = version;
    notice.textContent = 'Cargando reseñas…';
    try {
      const { data, count, error } = await db.from('catalog_reviews')
        .select('id,piece_id,kind,author,rating,body,created_at,status', { count: 'exact' })
        .eq('status', filter.value).order('created_at', { ascending: false }).order('id')
        .range(offset, offset + pageSize - 1);
      if (version !== ticket) return;
      if (offset && (error?.code === 'PGRST103' || (!error && !data.length))) {
        offset = Math.max(0, offset - pageSize);
        return load(message);
      }
      if (error) throw error;
      list.replaceChildren(...data.map(entry));
      if (filter.value === 'pending') {
        ++badgeVersion;
        pendingCount(count ?? offset + data.length);
      }
      const range = !data.length ? 'No hay reseñas ' + filter.selectedOptions[0].textContent.toLowerCase() + '.'
        : (count ?? offset + data.length) === 1 ? '1 reseña.' : 'Mostrando ' + (offset + 1) + ' a ' + (offset + data.length) +
          (count == null ? '.' : ' de ' + count + '.');
      notice.textContent = [message, range].filter(Boolean).join(' ');
      prev.hidden = !offset;
      next.hidden = count == null ? data.length < pageSize : offset + data.length >= count;
    } catch (error) {
      if (version === ticket) notice.textContent = explain(error);
    }
  }

  filter.onchange = () => { offset = 0; load(); };
  $('reload-reviews').onclick = () => load();
  prev.onclick = () => { offset = Math.max(0, offset - pageSize); load(); };
  next.onclick = () => { offset += pageSize; load(); };
  return {
    open(rows) {
      pieces = new Map(rows.map(p => [p.id, p]));
      offset = 0;
      filter.value = 'pending';
      load();
    },
    clear,
    refreshBadge,
  };
}
