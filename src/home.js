import { el, icons, icon, imageUrl, whatsapp } from './shared.js';
import { mountGallery } from './gallery.js';
import './gallery.css';
import './figure-studio.css';
import { createModelDisplay } from './model-display.js';
import { viewLabel } from './turntable.js';
import { hexColors, orderLink } from './filaments.js';
icons();
const $ = (id) => document.getElementById(id);
document.querySelectorAll('[data-wa]').forEach((a) => (a.href = whatsapp));
const film = $('print-film'),
  toggle = $('movie-toggle'),
  motion = matchMedia('(prefers-reduced-motion: reduce)');
const filmLabel = () => {
  const label = film.paused ? 'Reproducir animación' : 'Pausar animación';
  toggle.title = label;
  toggle.setAttribute('aria-label', label);
  toggle.innerHTML = icon(film.paused ? 'play' : 'pause');
};
film.addEventListener('play', filmLabel);
film.addEventListener('pause', filmLabel);
toggle.onclick = () =>
  film.paused ? film.play().catch(filmLabel) : film.pause();
motion.addEventListener('change', () => {
  if (motion.matches) film.pause();
});
if (!motion.matches) film.play().catch(filmLabel);
let current, currentFinish;
const display = createModelDisplay();
const dialog = $('piece-dialog');
function showPhoto(path) {
  display.close();
  const img = el('img');
  img.src = imageUrl(path);
  img.alt = current.title;
  $('detail-picture').replaceChildren(img);
  $('detail-thumbs')
    .querySelectorAll('button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.path === path)),
    );
  const rotate = $('rotate');
  if (rotate) {
    rotate.disabled = false;
    rotate.textContent = viewLabel(current.model);
    rotate.setAttribute('aria-pressed', 'false');
  }
}
async function rotateModel(button) {
  if (display.active) {
    showPhoto(current.images[0]);
    return;
  }
  button.disabled = true;
  button.textContent = 'Cargando modelo…';
  try {
    if (!(await display.open($('detail-picture'), current.model, { colors: hexColors(currentFinish) }))) return;
    button.disabled = false;
    button.textContent = 'Volver a la foto';
    button.setAttribute('aria-pressed', 'true');
    $('detail-thumbs')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', 'false'));
  } catch {
    showPhoto(current.images[0]);
    button.textContent = 'Reintentar vista 3D';
  }
}
function detail(piece, category, finish) {
  current = piece;
  currentFinish = finish;
  $('detail-title').textContent = piece.title;
  $('detail-category').textContent = category;
  $('detail-description').textContent = piece.description;
  $('detail-credit').textContent = piece.credit
    ? 'Modelo de ' + piece.credit
    : '';
  $('detail-order').href = orderLink(piece.title, finish);
  $('detail-tools').replaceChildren();
  $('detail-thumbs').replaceChildren();
  if (piece.model) {
    const b = el('button', 'soft', viewLabel(piece.model));
    b.id = 'rotate';
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => rotateModel(b);
    $('detail-tools').append(b);
  }
  if (piece.source_url?.startsWith('https://studio.tripo3d.ai/')) {
    const link = el('a', 'soft', 'Abrir modelo en Tripo');
    link.href = piece.source_url;
    link.target = '_blank';
    link.rel = 'noopener';
    $('detail-tools').append(link);
  }
  if (piece.images.length > 1)
    piece.images.forEach((path, i) => {
      const b = el('button', 'thumb');
      b.dataset.path = path;
      b.setAttribute('aria-label', 'Ver foto ' + (i + 1));
      const img = el('img');
      img.src = imageUrl(path);
      img.alt = '';
      b.append(img);
      b.onclick = () => showPhoto(path);
      $('detail-thumbs').append(b);
    });
  showPhoto(piece.images[0]);
  dialog.showModal();
  document.body.classList.add('modal-open');
  $('detail-close').focus();
}
$('detail-close').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  display.close();
  $('detail-picture').replaceChildren();
  document.body.classList.remove('modal-open');
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
mountGallery(detail);
