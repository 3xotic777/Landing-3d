import { setFor, setPhoto } from './sets.js';
import { el, icons, icon, imageUrl, whatsapp } from './shared.js';
import { mountGallery } from './gallery.js';
import './gallery.css';
import './figure-studio.css';
import './siesta.css';
import './cart.css';
import { createModelDisplay } from './model-display.js';
import { studioPrint, viewLabel } from './turntable.js';
import { hexColors, isStudioPhoto, showQuote } from './filaments.js';
import { designFor } from './finishes.js';
import { photoDesign } from './photo-design.js';
import { imageAlt } from './catalog-media.js';
icons();
const $ = (id) => document.getElementById(id);
document.querySelectorAll('[data-wa]').forEach((a) => (a.href = whatsapp));
if ($('print-film')) {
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
  let playRequested = !motion.matches;
  let inView = false;
  function syncFilm() {
    if (playRequested && inView && !document.hidden) film.play().catch(filmLabel);
    else film.pause();
  }
  function rewindFilm() {
    film.pause();
    if (film.currentTime > 0) film.currentTime = 0;
  }
  toggle.onclick = () => {
    playRequested = film.paused;
    if (playRequested) film.play().catch(filmLabel);
    else film.pause();
  };
  motion.addEventListener('change', () => {
    playRequested = !motion.matches;
    syncFilm();
  });
  // A visit via #catalogo should still start with an empty bed when scrolling up.
  // Preserve a frame the visitor explicitly paused to look at.
  const visibleFraction = 0.35;
  new IntersectionObserver(
    ([entry]) => {
      inView = entry.intersectionRatio >= visibleFraction;
      if (!inView && playRequested) rewindFilm();
      else syncFilm();
    },
    { threshold: visibleFraction },
  ).observe(film);
  document.addEventListener('visibilitychange', syncFilm);
  window.addEventListener('pagehide', rewindFilm);
  window.addEventListener('pageshow', syncFilm);
}
let current, currentFinish, currentCategory;
function describeDetail(photo) {
  let label = currentCategory;
  if (photo && setFor(current)) label += ' · Vista digital';
  else if (photo && designFor(current)?.painted) label += ' · Foto de referencia';
  if (photo && designFor(current)?.darkStudio) label += ' · Vista digital';
  if (!photo && currentFinish.design?.photo === 'studio') label += ' · Simulación del diseño';
  $('detail-category').textContent = label;
}
const display = createModelDisplay();
const dialog = $('piece-dialog');
function showPhoto(path) {
  display.close();
  describeDetail(true);
  const painted = $('detail-design');
  if (painted) {
    painted.textContent = 'Ver diseño';
    painted.setAttribute('aria-pressed', 'false');
  }
  const img = el('img');
  const source = setPhoto(current, path, !currentFinish.design);
  img.src = imageUrl(source);
  if (!currentFinish.design && isStudioPhoto(current, path)) {
    studioPrint(path, hexColors(currentFinish)).then(src => { img.src = src; }).catch(() => {});
  }
  img.alt = !currentFinish.design && isStudioPhoto(current, path) ? current.title : imageAlt(current, source);
  $('detail-picture').replaceChildren(img);
  $('detail-thumbs')
    .querySelectorAll('button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.path === path)),
    );
  const rotate = $('rotate');
  if (rotate) {
    rotate.disabled = false;
    rotate.textContent = viewLabel(current.model, currentFinish.design);
    rotate.setAttribute('aria-pressed', 'false');
  }
}
function firstPhoto() {
  if (setFor(current)) return current.images[0];
  return (currentFinish.design?.whiteBaseOnly && current.images[1]) || current.images[0];
}
async function rotateModel(button) {
  if (display.active) {
    showPhoto(firstPhoto());
    return;
  }
  button.disabled = true;
  button.textContent = 'Cargando modelo…';
  try {
    if (!(await display.open($('detail-picture'), current.model, { colors: hexColors(currentFinish), design: currentFinish.design }))) return;
    describeDetail(false);
    button.disabled = false;
    button.textContent = 'Volver a la foto';
    button.setAttribute('aria-pressed', 'true');
    $('detail-thumbs')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', 'false'));
  } catch {
    showPhoto(firstPhoto());
    button.textContent = 'Reintentar vista 3D';
  }
}
function detail(piece, category, finish) {
  current = piece;
  currentFinish = finish;
  currentCategory = category;
  const design = designFor(piece);
  $('detail-picture').classList.toggle('night-studio', Boolean(design?.darkStudio));
  $('detail-picture').classList.toggle('rim-light', design?.key === 'xenomorfo');
  dialog.classList.toggle('set-details', Boolean(setFor(piece)));
  $('detail-title').textContent = piece.title;
  $('detail-description').textContent = piece.description;
  $('detail-credit').textContent = piece.credit
    ? 'Modelo de ' + piece.credit
    : '';
  showQuote('detail', piece, finish);
  $('detail-tools').replaceChildren();
  $('detail-thumbs').replaceChildren();
  if (piece.model) {
    const b = el('button', 'soft', viewLabel(piece.model, finish.design));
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
      b.setAttribute('aria-label', 'Ver foto ' + (i + 1) + ' · ' + imageAlt(piece, setPhoto(piece, path, !finish.design)));
      const img = el('img');
      img.src = imageUrl(setPhoto(piece, path, !finish.design));
      img.alt = '';
      b.append(img);
      b.onclick = () => showPhoto(path);
      $('detail-thumbs').append(b);
    });
  showPhoto(firstPhoto());
  dialog.showModal();
  if (finish.design && piece.model) rotateModel($('rotate'));
  if (finish.design?.photo) {
    const btn = el('button', 'soft', 'Ver diseño');
    btn.id = 'detail-design';
    btn.setAttribute('aria-pressed', 'false');
    btn.onclick = async () => {
      if (btn.getAttribute('aria-pressed') === 'true') {
        showPhoto(piece.images[0]);
        return;
      }
      const image = el('img');
      btn.setAttribute('aria-pressed', 'true');
      try {
        image.src = await photoDesign(finish.design);
      } catch {
        btn.textContent = 'Reintentar diseño';
        btn.setAttribute('aria-pressed', 'false');
        return;
      }
      if (current !== piece || !dialog.open || btn.getAttribute('aria-pressed') !== 'true') return;
      describeDetail(false);
      image.alt = imageAlt(piece) + ', ' + finish.design.name;
      $('detail-picture').replaceChildren(image);
      btn.textContent = 'Volver a la foto';
      $('detail-thumbs').querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', 'false'));
    };
    $('detail-tools').append(btn);
    btn.click();
  }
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
