import { catalog, el, icons, icon, imageUrl, whatsapp } from './shared.js';
import { isTurntable, showTurntable, viewLabel } from './turntable.js';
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
let sections = [],
  pieces = [],
  active = 'all',
  viewer,
  viewEpoch = 0,
  current;
const dialog = $('piece-dialog');
function disposeView() {
  viewEpoch++;
  viewer?.dispose();
  viewer = null;
}
function showPhoto(path) {
  disposeView();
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
    rotate.textContent = viewLabel(current.model);
    rotate.setAttribute('aria-pressed', 'false');
  }
}
async function rotateModel(button) {
  if (viewer) {
    showPhoto(current.images[0]);
    return;
  }
  const id = current.model;
  disposeView();
  const epoch = viewEpoch;
  button.disabled = true;
  button.textContent = 'Cargando modelo…';
  try {
    const showModel = isTurntable(id)
      ? showTurntable
      : (await import('./viewer.js')).showModel;
    if (epoch !== viewEpoch) return;
    const host = el('div', 'model-canvas');
    host.setAttribute('aria-label', 'Modelo 3D. Arrastra para girar.');
    $('detail-picture').replaceChildren(host);
    const loaded = await showModel(host, id);
    if (epoch !== viewEpoch) {
      loaded.dispose();
      return;
    }
    viewer = loaded;
    button.textContent = 'Volver a la foto';
    button.setAttribute('aria-pressed', 'true');
    $('detail-thumbs')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', 'false'));
  } catch {
    if (epoch === viewEpoch) {
      showPhoto(current.images[0]);
      button.textContent = 'Reintentar vista 3D';
    }
  } finally {
    button.disabled = false;
  }
}
function detail(piece) {
  current = piece;
  $('detail-title').textContent = piece.title;
  $('detail-category').textContent =
    sections.find((s) => s.id === piece.section_id)?.name || '';
  $('detail-description').textContent = piece.description;
  $('detail-credit').textContent = piece.credit
    ? 'Modelo de ' + piece.credit
    : '';
  $('detail-order').href =
    whatsapp +
    '&text=' +
    encodeURIComponent(
      'Hola, me interesa la pieza «' +
        piece.title +
        '». ¿Me ayudan a cotizarla?',
    );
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
  disposeView();
  $('detail-picture').replaceChildren();
  document.body.classList.remove('modal-open');
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
function draw() {
  const filtered =
    active === 'all' ? pieces : pieces.filter((p) => p.section_id === active);
  $('count').textContent =
    filtered.length + ' ' + (filtered.length === 1 ? 'pieza' : 'piezas');
  $('filters')
    .querySelectorAll('button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.id === active)),
    );
  $('grid').replaceChildren();
  const status = $('catalog-status');
  status.textContent = filtered.length
    ? ''
    : 'Próximamente encontrarás piezas en esta sección.';
  for (const p of filtered) {
    const card = el('button', 'card');
    card.setAttribute('aria-label', 'Ver ' + p.title);
    const photo = el('div', 'card-photo');
    const img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = imageUrl(p.images[0]);
    img.alt = p.title;
    photo.append(img);
    if (p.model) {
      const badge = el('span', 'model-icon');
      badge.innerHTML = icon('cube');
      badge.title = viewLabel(p.model);
      photo.append(badge);
    }
    const info = el('div', 'card-info'),
      text = el('div');
    text.append(
      el(
        'span',
        'category-label',
        sections.find((s) => s.id === p.section_id)?.name,
      ),
      el('h3', '', p.title),
    );
    const arrow = el('span', 'card-arrow');
    arrow.innerHTML = icon('upRight');
    info.append(text, arrow);
    card.append(photo, info);
    card.onclick = () => detail(p);
    $('grid').append(card);
  }
}
async function load() {
  const status = $('catalog-status');
  status.textContent = 'Cargando el catálogo…';
  try {
    ({ sections, pieces } = await catalog());
    $('filters').replaceChildren();
    [{ id: 'all', name: 'Todas' }, ...sections].forEach((s) => {
      const b = el('button', 'chip');
      b.dataset.id = s.id;
      if (s.id === 'all') {
        const g = el('span');
        g.innerHTML = icon('grid');
        b.append(g);
      }
      b.append(document.createTextNode(s.name));
      b.onclick = () => {
        active = s.id;
        draw();
      };
      $('filters').append(b);
    });
    draw();
  } catch {
    status.replaceChildren(
      document.createTextNode('No se pudo cargar el catálogo. '),
    );
    const b = el('button', 'soft', 'Volver a intentar');
    b.onclick = load;
    status.append(b);
  }
}
load();
