import { db, supabaseUrl } from './shared.js';
import { publishableKey } from './catalog-data.js';
import { isAttempt } from './purchase.js';
import { publicReviews, reviewRows, reviewSummary } from './review-data.js';
import './reviews.css';

const $ = id => document.getElementById(id);
const messages = {
  unverified: 'No pudimos verificar la compra. Comprueba el correo, la referencia y que el pedido aprobado incluya esta pieza.',
  duplicate: 'Ya recibimos una reseña de esta pieza para este pedido.',
  limited: 'Espera un minuto y vuelve a intentarlo.',
  invalid: 'Revisa el nombre público, el correo y el comentario. El nombre debe empezar por una letra y el comentario debe tener al menos 5 caracteres.',
  private: 'Quita del comentario los datos de contacto, enlaces o referencias antes de enviarlo.',
  unavailable: 'No pudimos enviar tu reseña. El comentario sigue aquí para que puedas reintentarlo.',
};

export function mountReviews() {
  const section = $('resenas');
  const list = $('review-list');
  const more = $('review-more');
  const summary = $('review-summary');
  const status = $('review-load-status');
  const link = $('review-link');
  const dialog = $('review-dialog');
  const form = $('review-form');
  const send = $('review-send');
  const error = $('review-error');
  let current, sequence = 0, timer, activeForm = 0;
  function controls() {
    more.hidden = list.childElementCount >= Number(section.dataset.total);
    more.textContent = 'Ver más reseñas';
    more.disabled = false;
  }

  async function load(offset = 0) {
    const ticket = ++sequence;
    more.disabled = true;
    status.textContent = '';
    const page = await publicReviews(db, current.id, offset);
    if (ticket !== sequence) return;
    more.disabled = false;
    if (!page) {
      if (offset) status.textContent = 'No pudimos cargar más reseñas.';
      else summary.textContent = reviewSummary(null).text;
      more.textContent = 'Reintentar';
      more.hidden = false;
      return;
    }
    // A publication or removal may have shifted the next page.
    if (offset && page.count !== Number(section.dataset.total)) return load(0);
    if (!offset) list.replaceChildren();
    const info = reviewSummary(page);
    summary.textContent = info.text;
    link.textContent = info.link;
    section.dataset.total = page.count;
    section.dataset.forPiece = current.id;
    list.insertAdjacentHTML('beforeend', reviewRows(page.entries));
    controls();
    if (offset) status.textContent = 'Mostrando ' + list.childElementCount + ' de ' + page.count + ' reseñas.';
  }

  function show(piece) {
    if (piece.id === current?.id) return;
    ++sequence;
    clearTimeout(timer);
    if (dialog.open) dialog.close();
    current = piece;
    $('review-open').hidden = false;
    $('review-piece').textContent = piece.title;
    status.textContent = '';
    if (section.dataset.forPiece === piece.id) return controls();
    delete section.dataset.forPiece;
    list.replaceChildren();
    link.textContent = 'Reseñas';
    summary.textContent = 'Consultando reseñas…';
    more.hidden = true;
    timer = setTimeout(() => load(), 160);
  }
  more.onclick = () => load(list.childElementCount);
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  };

  $('review-open').onclick = () => {
    ++activeForm;
    form.reset();
    form.hidden = false;
    $('review-received').hidden = true;
    dialog.setAttribute('aria-labelledby', 'review-dialog-title');
    $('review-dialog-title').textContent = current.title;
    $('rating-label').textContent = '';
    error.textContent = '';
    send.disabled = false;
    send.textContent = 'Enviar reseña';
    try {
      const saved = sessionStorage.getItem('capa:resena:' + current.id);
      if (isAttempt(saved)) form.elements.reference.value = saved;
    } catch { /* The buyer can always type the reference. */ }
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  dialog.addEventListener('close', () => { ++activeForm; form.reset(); });
  $('review-close').onclick = $('review-done').onclick = () => dialog.close();
  $('review-stars').onchange = () => {
    const stars = form.elements.rating.value;
    $('rating-label').textContent = stars + ' de 5';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    const ticket = activeForm;
    const data = Object.fromEntries(new FormData(form));
    data.pieceId = current.id;
    data.rating = Number(data.rating);
    data.consent = form.elements.consent.checked;
    data.reference = data.reference.trim();
    if (!isAttempt(data.reference)) {
      error.textContent = 'Usa los 36 caracteres de la referencia del pedido, incluidos los guiones.';
      form.elements.reference.focus();
      return;
    }
    send.disabled = true;
    send.textContent = 'Verificando compra…';
    error.textContent = '';
    let state = 'unavailable';
    try {
      const response = await fetch(supabaseUrl + '/functions/v1/resenas', {
        method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(15000),
        headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      });
      const result = await response.json();
      if (response.ok && result.state === 'pending') state = 'pending';
      else if (Object.hasOwn(messages, result.state)) state = result.state;
    } catch { /* Keep the text so the customer can retry. */ }
    if (ticket !== activeForm || !dialog.open) return;
    send.disabled = false;
    send.textContent = 'Enviar reseña';
    if (state !== 'pending') {
      error.textContent = messages[state];
      error.scrollIntoView({ block: 'nearest' });
      return;
    }
    form.reset();
    form.hidden = true;
    $('review-received').hidden = false;
    dialog.setAttribute('aria-labelledby', 'review-thanks');
    $('review-thanks').focus();
  };
  return { show };
}
