import { el, whatsapp } from './shared.js';
import { deliveryWindow, formatCOP, preparationForOrder, shippingNote } from './finishes.js';
import {
  addSelection, cartKey, cartLabel, cartMessage, cartUrl, countLabel, isFile, legacyKey,
  lineKey, maxUnits, resolveCart, selectionFor,
} from './cart.js';
import { readCart, saveCart } from './cart-storage.js';
import { cartDetails, cartImage } from './cart-view.js';
import { setOrderQuantity } from './filaments.js';
import { fileFor } from './purchase.js';
import { isNameTag, tagLabel, validTag } from './name-tag.js';

const $ = id => document.getElementById(id);
const chat = message => {
  const url = new URL(whatsapp);
  url.searchParams.set('text', message);
  return url.href;
};

export function mountCart(catalog) {
  const dialog = $('key-dialog'), items = $('key-items'), nav = $('key-nav');
  const controls = ['key', 'detail'].map(id => ({
    qty: $(id + '-qty'), minus: $(id + '-minus'), plus: $(id + '-plus'), add: $(id + '-add'),
    notice: $(id + '-notice'), bag: $(id + '-bag'),
    digital: $((id === 'key' ? 'figure' : id) + '-file-add'),
  }));
  let lines = [], basket, piece, selected, canSave = true;
  const left = () => maxUnits - (basket?.quantity || 0);
  const hasFile = () => lines.some(line => isFile(line) && line.pieceId === piece?.id);
  const notify = message => controls.forEach(c => { c.notice.textContent = message; });
  const open = () => { if (basket && !dialog.open) dialog.showModal(); };

  function amounts(value) {
    const n = Number(value);
    const valid = Number.isInteger(n) && n > 0 && n <= left();
    const custom = isNameTag(piece), ready = custom && validTag(selected);
    for (const c of controls) {
      if (c.qty.value !== String(value)) c.qty.value = value;
      c.qty.max = Math.max(1, left());
      c.qty.disabled = !left();
      c.minus.disabled = !left() || n <= 1;
      c.plus.disabled = n >= left();
      c.add.disabled = !valid || (custom && !ready);
      c.digital.disabled = !left() && !hasFile();
    }
    if (selected && !selected.number && !custom) {
      setOrderQuantity('figure', valid ? n : 1);
      setOrderQuantity('detail', valid ? n : 1);
    }
    if (custom) {
      $('key-wa').href = chat(ready
        ? '¡Hola! Quiero pedir ' + (valid ? n : 1) + ' × ' + piece.title + ' · ' + tagLabel(selected) + '.'
        : '¡Hola! Quiero personalizar un llavero con nombre.');
    }
    if (selected?.number) $('key-wa').href = chat('¡Hola! Quiero pedir ' + (valid ? n : 1) +
      ' × ' + piece.title + ' de la colección Modo Siesta. ' + cartLabel(selected) + '.');
  }

  function select(product, finish, options) {
    const reset = piece?.id !== product.id;
    piece = product;
    selected = options || selectionFor(piece, finish);
    $('cart-controls').hidden = false;
    $('key-links').hidden = !options;
    notify('');
    fileButtons();
    amounts(reset ? 1 : controls[0].qty.value);
  }

  function fileButtons() {
    const offered = Boolean(fileFor(piece));
    for (const { digital } of controls) {
      digital.hidden = !offered;
      digital.lastElementChild.textContent = hasFile() ? 'Archivo en el carrito · Ver' : 'Agregar archivo al carrito';
    }
  }

  function add(line) {
    const next = addSelection(lines, line);
    if (next.error) return notify(next.error);
    const resolved = resolveCart(next.lines, catalog());
    if (!resolved) return notify('Esta opción cambió. Vuelve a seleccionar el acabado.');
    lines = next.lines;
    const item = resolved.lines[lines.findIndex(x => lineKey(x) === lineKey(line))];
    amounts(1);
    refresh(true);
    notify('Agregaste ' + line.quantity + ' × ' + piece.title + ' · ' + cartLabel(item) +
      (!item.unitPrice ? '. Cotiza esta opción por WhatsApp.' : '') +
      (!canSave ? ' El carrito solo se conservará en esta página.' : ''));
  }

  function adjust(i, delta) {
    const line = lines[i];
    if (delta > left()) return;
    const scroll = items.scrollTop;
    line.quantity += delta;
    if (!line.quantity) lines.splice(i, 1);
    refresh(true);
    if (!basket) return notify('Tu carrito está vacío.');
    const row = items.children[Math.min(i, items.children.length - 1)];
    items.scrollTop = scroll;
    const step = delta > 0 ? '.key-step button:last-child' : '.key-step button:first-child';
    const button = line.quantity && row.querySelector(step + ':not(:disabled)');
    (button || row.querySelector('.key-remove')).focus({ preventScroll: true });
  }

  function row(line, i) {
    const entry = el('li', 'key-item');
    const info = el('div');
    const name = line.title + ', ' + cartLabel(line);
    const remove = el('button', 'key-remove', 'Quitar');
    remove.setAttribute('aria-label', 'Quitar ' + name);
    remove.onclick = () => adjust(i, -line.quantity);
    info.append(el('strong', '', line.title), cartDetails(line), remove);
    const cost = el('div', 'key-cost');
    if (line.unitPrice && line.regularPrice > line.unitPrice)
      cost.append(el('s', '', formatCOP(line.quantity * line.regularPrice)));
    cost.append(el('b', '', line.unitPrice ? formatCOP(line.quantity * line.unitPrice) : 'A cotizar'));
    if (!isFile(line)) {
      const step = el('div', 'key-step');
      for (const k of [-1, 1]) {
        const btn = el('button', '', k > 0 ? '+' : '−');
        btn.setAttribute('aria-label', (k > 0 ? 'Sumar ' : 'Restar ') + name);
        btn.disabled = k > 0 ? !left() : line.quantity === 1;
        btn.onclick = () => adjust(i, k);
        if (k > 0) step.append(el('span', '', line.quantity));
        step.append(btn);
      }
      cost.append(step);
    } else cost.append(el('small', '', 'Descarga'));
    entry.append(cartImage(line, catalog().find(p => p.id === line.pieceId)), info, cost);
    return entry;
  }

  function refresh(save = false) {
    basket = resolveCart(lines, catalog());
    if (!basket && lines.length) {
      lines = lines.filter(line => resolveCart([line], catalog()));
      basket = resolveCart(lines, catalog());
    }
    if (save) canSave = saveCart(lines);
    const value = Number(controls[0].qty.value);
    amounts(value > left() ? 1 : value);
    fileButtons();
    nav.hidden = !basket;
    controls.forEach(c => { c.bag.hidden = !basket; });
    notify(!left() ? 'Llegaste al máximo de 99 artículos por pedido.' : '');
    if (!basket) {
      items.replaceChildren();
      if (dialog.open) dialog.close();
      return;
    }
    const { quantity, subtotal, physical, digital, quoted, payable } = basket;
    const money = subtotal ? formatCOP(subtotal) : 'A cotizar';
    nav.querySelector('b').textContent = quantity;
    nav.setAttribute('aria-label', 'Ver carrito, ' + countLabel(quantity));
    for (const { bag } of controls) {
      bag.firstElementChild.textContent = 'Ver carrito · ' + quantity;
      bag.querySelector('strong').textContent = money;
    }
    items.replaceChildren(...basket.lines.map(row));
    $('key-summary').firstElementChild.textContent = (subtotal ? 'Subtotal · ' : '') + countLabel(subtotal ? physical + digital : quantity);
    $('key-summary').lastElementChild.textContent = money;
    const delivery = physical && deliveryWindow(preparationForOrder(basket.lines, catalog()));
    $('cart-delivery').textContent = [delivery ? shippingNote + ' ' + delivery.estimate : '',
      digital ? 'Descargas al aprobarse el pago.' : ''].filter(Boolean).join(' ');
    $('cart-quotes').hidden = !quoted;
    $('cart-quotes').textContent = subtotal
      ? countLabel(quoted) + ' por cotizar. ' + (quoted === 1 ? 'Quedará' : 'Quedarán') + ' en el carrito.'
      : 'Cotiza tu selección por WhatsApp para confirmar el precio y la entrega.';
    const pay = $('key-pay');
    pay.hidden = !subtotal;
    if (subtotal) pay.href = cartUrl(payable);
    else pay.removeAttribute('href');
    pay.firstElementChild.textContent = quoted ? 'Pagar ' + countLabel(physical + digital) : 'Ir al pago';
    $('key-chat').textContent = quoted ? 'Cotizar por WhatsApp' : 'Pedir por WhatsApp';
    const request = quoted ? resolveCart(lines.filter((_, i) => !basket.lines[i].unitPrice), catalog()) : basket;
    $('key-chat').href = chat(cartMessage(request, money));
  }

  function restore() {
    if (!catalog()) return;
    if (canSave) lines = readCart() || lines;
    refresh();
    if (location.hash === '#carrito') {
      history.replaceState(history.state, '', location.pathname + location.search + '#catalogo');
      $('catalogo').scrollIntoView({ block: 'start', behavior: 'instant' });
      open();
    }
  }

  for (const c of controls) {
    c.minus.onclick = () => { c.qty.stepDown(); amounts(c.qty.value); notify(''); };
    c.plus.onclick = () => { c.qty.stepUp(); amounts(c.qty.value); notify(''); };
    c.qty.oninput = () => {
      amounts(c.qty.value);
      notify(isNameTag(piece) && !validTag(selected) ? 'Escribe el nombre para agregarlo.' :
        c.add.disabled ? 'Elige entre 1 y ' + c.qty.max + ' unidades.' : '');
    };
    c.qty.onchange = () => {
      amounts(Math.max(1, Math.min(Math.trunc(Number(c.qty.value)) || 1, Number(c.qty.max))));
      notify('');
    };
    c.add.onclick = () => add({ ...selected, quantity: Number(c.qty.value) });
    c.digital.onclick = () => hasFile() ? open() : add({ pieceId: piece.id, variant: 'digital', quantity: 1 });
    c.bag.onclick = open;
  }
  nav.onclick = open;
  $('key-close').onclick = $('key-more').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
  window.addEventListener('storage', e => { if ([cartKey, legacyKey, null].includes(e.key)) restore(); });
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  return { select, restore, refresh };
}
