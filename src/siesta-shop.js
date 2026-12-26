import { el } from './shared.js';
import { showQuote } from './filaments.js';
import { designFor, initialFinish, white } from './finishes.js';
import { siestaImage, siestaNumber, siestaModel } from './siesta.js';
import { lineLabel } from './siesta-cart.js';

const $ = id => document.getElementById(id);
const skies = [1,4,2,1,3,3,4,2,1,3,2,1,4,3,2,4,1,2,3,4,4];
const setOption = (id, selected) => $(id).setAttribute('aria-pressed', String(selected));

export function mountKeychains(cart) {
  const panel = $('key-shop');
  const viewport = $('stage-view'), photo = $('stage-photo'), picture = $('stage-image');
  const stage = viewport.closest('.figure-stage'), studio = stage.closest('.figure-studio');
  const range = $('key-angle');
  let piece, number, fixed = false, plain = false, controller, viewer;
  const selection = () => ({ number, fixed, white: plain, quantity: 1 });
  const currentImage = () => siestaImage(number, fixed, plain);
  const all = () => !document.querySelector('#catalogo[data-piece-id]') &&
    document.querySelector('#catalogo[data-keychains]') && !$('piece-search').value &&
    !location.hash.startsWith('#catalogo/');
  $('key-all').onclick = e => {
    if (!all() || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    $('piece-strip').scrollIntoView({ block: 'start' });
    $('piece-strip').querySelector('[aria-current]')?.focus({ preventScroll: true });
  };

  function refresh() {
    if (!piece) return;
    const finish = plain ? white() : initialFinish(designFor(piece), piece);
    showQuote('figure', piece, finish);
    picture.src = currentImage();
    picture.alt = 'Llavero ' + piece.title + ', ' + lineLabel(selection());
    setOption('key-white', plain);
    setOption('key-color', !plain);
    setOption('key-fixed', fixed);
    setOption('key-flex', !fixed);
    $('feature-description').textContent = plain
      ? 'El relieve del modelo queda en blanco para que puedas pintarlo a tu gusto.' : piece.description;
    if (finish.design?.inks.length > 4)
      $('feature-description').textContent += ' Incluye detalles pintados a mano.';
    cart.select(piece, finish, selection());
  }
  function pose(angle) {
    range.value = angle;
    $('key-degrees').textContent = angle + '°';
    viewer?.pose(angle);
  }
  range.oninput = () => pose(Number(range.value));
  $('key-reset').onclick = () => { viewer?.home(); pose(0); };
  $('key-in').onclick = () => viewer?.zoomBy(1.16);
  $('key-out').onclick = () => viewer?.zoomBy(1 / 1.16);
  function stop() {
    controller?.abort();
    controller = viewer = null;
  }
  function movement() {
    $('key-motion').hidden = fixed || !viewer;
    $('key-still').hidden = !fixed && Boolean(viewer);
    $('key-still').textContent = fixed ? 'Una sola pieza, sin articulaciones.' : 'La cabeza y la cola giran hacia los lados.';
    $('key-zoom').hidden = !viewer;
  }
  async function open() {
    stop();
    controller = new AbortController();
    const { signal } = controller;
    photo.hidden = false;
    photo.disabled = true;
    photo.classList.remove('sculpture');
    photo.style.removeProperty('--studio-image');
    photo.setAttribute('aria-label', 'Vista de ' + piece.title);
    viewport.hidden = false;
    viewport.classList.add('loading-model');
    $('stage-category').textContent = 'Modo Siesta';
    $('figure-hint').textContent = '';
    $('retry-figure').hidden = true;
    movement();
    const fallback = () => {
      if (signal.aborted) return;
      stop();
      viewport.hidden = true;
      photo.hidden = false;
      $('figure-hint').textContent = 'Vista del llaverito';
      $('retry-figure').hidden = false;
      movement();
    };
    try {
      const { openSiesta } = await import('./siesta-viewer.js');
      if (signal.aborted) return;
      const view = await openSiesta(viewport, { number, fixed, white: plain, angle: 0, signal, onContextLost: fallback });
      if (signal.aborted) return view.close();
      viewer = view;
      viewer.single(plain);
      viewport.classList.remove('loading-model');
      photo.hidden = true;
      $('figure-hint').textContent = 'Arrastra para girar';
      movement();
    } catch { fallback(); }
  }
  function version(next) {
    if (next === fixed) return;
    fixed = next;
    pose(0);
    refresh();
    open();
  }
  function color(next) {
    plain = next;
    viewer?.single(plain);
    refresh();
  }
  $('key-flex').onclick = () => version(false);
  $('key-fixed').onclick = () => version(true);
  $('key-white').onclick = () => color(true);
  $('key-color').onclick = () => color(false);
  function show(next) {
    piece = next;
    number = siestaNumber(next);
    stage.style.setProperty('--siesta-sky', 'url(/media/siesta-cielo-' + skies[number - 1] + '.webp)');
    studio.classList.add('siesta');
    panel.hidden = false;
    $('key-dots').replaceChildren(...siestaModel(piece).inks.map(([, hex]) => {
      const dot = el('i');
      dot.style.background = hex;
      return dot;
    }));
    pose(0);
    refresh();
    open();
  }
  function close() {
    if (!piece) return;
    stop();
    piece = null;
    stage.style.removeProperty('--siesta-sky');
    studio.classList.remove('siesta');
    panel.hidden = $('key-zoom').hidden = true;
    viewport.classList.remove('loading-model');
  }
  const focus = () => stage.scrollIntoView({ block: 'start', behavior: 'instant' });
  return { show, close, retry: open, refresh, focus };
}
