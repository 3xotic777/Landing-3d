import { el, whatsapp } from './shared.js';
import { showQuote } from './filaments.js';
import { designFor, initialFinish, white, formatCOP } from './finishes.js';
import { siestaImage, siestaNumber, siestaModel } from './siesta.js';
import { encodeBasket, decodeBasket, lineLabel, lineAmount, maxBasketLines, resolveBasket } from './siesta-cart.js';

const $ = id => document.getElementById(id);
const storageKey = 'capa:llaveritos';
const skies = [1,4,2,1,3,3,4,2,1,3,2,1,4,3,2,4,1,2,3,4,4];
const chat = message => {
  const url = new URL(whatsapp);
  url.searchParams.set('text', message);
  return url.href;
};
const units = n => n === 1 ? '1 llaverito' : n + ' llaveritos';
const setOption = (id, selected) => $(id).setAttribute('aria-pressed', String(selected));

export function mountKeychains(catalog) {
  const panel = $('key-shop'), bag = $('key-bag'), dialog = $('key-dialog');
  const nav = $('key-nav');
  const viewport = $('stage-view'), photo = $('stage-photo'), picture = $('stage-image');
  const stage = viewport.closest('.figure-stage'), studio = stage.closest('.figure-studio');
  const qty = $('key-qty'), notice = $('key-notice'), items = $('key-items');
  const range = $('key-angle');
  let piece, number, fixed = false, plain = false, controller, viewer;
  let lines = [], basket = null;
  const selection = () => ({ number, fixed, white: plain, quantity: Number(qty.value) });
  const currentImage = () => siestaImage(number, fixed, plain);
  function available() {
    const left = 99 - (basket?.quantity || 0);
    qty.max = Math.max(1, left);
    const n = Number(qty.value);
    qty.disabled = !left;
    $('key-minus').disabled = !left || n <= 1;
    $('key-plus').disabled = n >= left;
    $('key-add').disabled = !Number.isInteger(n) || n < 1 || n > left;
    if (!piece) return;
    const item = selection();
    const amount = n > 0 && n <= left && Number.isInteger(n) ? n : 1;
    $('key-wa').href = chat('¡Hola! Quiero pedir ' + amount + ' × ' + piece.title +
      ' de la colección Modo Siesta. ' + lineLabel(item) + '.');
  }
  function adjust(index, change) {
    const line = lines[index];
    if (change > 0 && basket.quantity >= 99) return;
    line.quantity += change;
    if (line.quantity < 1) lines.splice(index, 1);
    updateBasket(true);
    if (!basket) {
      dialog.close();
      notice.textContent = 'Tu carrito está vacío.';
    } else {
      const row = items.children[Math.min(index, lines.length - 1)];
      row.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    }
  }
  function row(line, i) {
    const entry = el('li', 'key-item');
    const info = el('div');
    const label = lineLabel(line);
    const img = el('img');
    img.src = siestaImage(line.number, line.fixed, line.white);
    img.alt = '';
    const step = el('div', 'key-step');
    const remove = el('button', 'key-remove', 'Quitar');
    remove.setAttribute('aria-label', 'Quitar ' + line.title + ', ' + label);
    remove.onclick = () => adjust(i, -line.quantity);
    for (const k of [-1, 1]) {
      const btn = el('button', '', k > 0 ? '+' : '−');
      btn.setAttribute('aria-label', (k > 0 ? 'Sumar ' : 'Restar ') + line.title + ', ' + label);
      btn.disabled = k > 0 ? basket.quantity === 99 : line.quantity === 1;
      btn.onclick = () => adjust(i, k);
      if (k > 0) step.append(el('span', '', line.quantity));
      step.append(btn);
    }
    info.append(el('strong', '', line.title), el('small', '', label), remove);
    const cost = el('div', 'key-cost');
    cost.append(el('b', '', formatCOP(lineAmount(line))), step);
    entry.append(img, info, cost);
    return entry;
  }
  function updateBasket(save = false) {
    basket = resolveBasket(lines, catalog());
    if (save) {
      try {
        if (basket) localStorage.setItem(storageKey, encodeBasket(lines));
        else localStorage.removeItem(storageKey);
      } catch { /* The checkout URL carries the full selection without local storage. */ }
    }
    nav.hidden = bag.hidden = !basket;
    notice.textContent = '';
    if (Number(qty.value) > 99 - (basket?.quantity || 0)) qty.value = 1;
    available();
    if (!basket) {
      items.replaceChildren();
      if (dialog.open) dialog.close();
      return;
    }
    const { quantity, subtotal } = basket;
    nav.querySelector('b').textContent = quantity;
    nav.setAttribute('aria-label', 'Ver carrito de llaveritos, ' + units(quantity));
    const money = formatCOP(subtotal);
    bag.firstElementChild.textContent = 'Ver carrito · ' + quantity;
    bag.querySelector('strong').textContent = money;
    items.replaceChildren(...basket.lines.map(row));
    $('key-summary').firstElementChild.textContent = 'Subtotal · ' + units(quantity);
    $('key-summary').lastElementChild.textContent = money;
    $('key-pay').href = '/pago/?llaveritos=' + encodeBasket(lines);
    const text = basket.lines.map(x => x.quantity + ' × ' + x.title + ' · ' + lineLabel(x)).join('\n');
    $('key-chat').href = chat('¡Hola! Quiero estos llaveritos de Modo Siesta.\n' + text +
      '\nSubtotal de ' + money + ' antes del envío.');
    if (quantity === 99) notice.textContent = 'Llegaste al máximo de 99 unidades por pedido.';
  }
  function restore() {
    if (!catalog()) return;
    try {
      const data = decodeBasket(localStorage.getItem(storageKey)) || [];
      lines = data.filter(line => resolveBasket([line], catalog()));
    } catch { /* Keep the basket in this tab. */ }
    updateBasket();
  }
  window.addEventListener('storage', e => { if (e.key === storageKey || e.key === null) restore(); });
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  $('key-minus').onclick = () => { qty.stepDown(); available(); };
  $('key-plus').onclick = () => { qty.stepUp(); available(); };
  qty.oninput = () => {
    available();
    notice.textContent = $('key-add').disabled ? 'Elige entre 1 y ' + qty.max + ' unidades.' : '';
  };
  qty.onchange = () => {
    qty.value = Math.max(1, Math.min(Math.trunc(Number(qty.value)) || 1, Number(qty.max)));
    available();
    notice.textContent = '';
  };
  $('key-add').onclick = () => {
    const item = selection();
    const next = lines.map(x => ({ ...x }));
    const existing = next.find(x => x.number === number && x.white === plain && x.fixed === fixed);
    if (existing) existing.quantity += item.quantity;
    else next.push(item);
    if (next.length > maxBasketLines) {
      notice.textContent = 'Puedes combinar hasta ' + maxBasketLines + ' variantes diferentes por pedido.';
      return;
    }
    if (!resolveBasket(next, catalog())) {
      notice.textContent = 'Revisa las cantidades. El máximo es de 99 por pedido.';
      return;
    }
    lines = next;
    qty.value = 1;
    updateBasket(true);
    if (basket.quantity < 99) notice.textContent = 'Agregaste ' + item.quantity + ' × ' + piece.title + ' · ' + lineLabel(item);
  };
  nav.onclick = bag.onclick = () => { if (basket) dialog.showModal(); };
  $('key-close').onclick = () => dialog.close();
  $('key-more').onclick = () => { dialog.close(); $('key-all').click(); };
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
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
    updateBasket();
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
    qty.value = 1;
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
  return { show, close, retry: open, refresh, restore, focus };
}
