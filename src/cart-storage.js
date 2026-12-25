import { cartKey, decodeCart, encodeCart, legacyKey, lineKey } from './cart.js';
import { decodeBasket } from './siesta-cart.js';

export function saveCart(lines, store) {
  try {
    store ??= localStorage;
    const value = encodeCart(lines);
    if (lines.length && !value) return false;
    if (value) store.setItem(cartKey, value);
    else store.removeItem(cartKey);
    store.removeItem(legacyKey);
    return true;
  } catch { return false; }
}

export function readCart(store) {
  try {
    store ??= localStorage;
    const value = store.getItem(cartKey);
    if (value !== null) return decodeCart(value) || [];
    const previous = decodeBasket(store.getItem(legacyKey));
    if (previous) saveCart(previous, store);
    return previous || [];
  } catch { return null; }
}

// A checkout link may be shared. Only associate it with the buyer's local cart
// when the paid selections are actually in it. Quotes stay in the cart.
export function rememberBasket(id, lines, store) {
  try {
    store ??= localStorage;
    const cart = readCart(store);
    const paid = encodeCart(lines);
    if (!paid || !cart?.length) return;
    const keys = new Set(lines.map(lineKey));
    if (encodeCart(cart.filter(row => keys.has(lineKey(row)))) !== paid) return;
    store.setItem(cartKey + ':' + id, JSON.stringify({ before: encodeCart(cart), paid }));
  } catch { /* The checkout link works without cart storage. */ }
}

export function syncBasket(order, store) {
  if (!['paid', 'failed', 'canceled', 'refunded'].includes(order.status)) return;
  try {
    store ??= localStorage;
    const key = cartKey + ':' + order.reference;
    const oldKey = legacyKey + ':' + order.reference;
    const saved = store.getItem(key);
    const previous = store.getItem(oldKey);
    if (!saved && !previous) return;
    const { before, paid } = saved ? JSON.parse(saved) : { before: previous, paid: previous };
    const cart = readCart(store);
    const lines = decodeCart(paid);
    // Don't undo changes in another tab or remove a product added after a receipt.
    if (order.status === 'paid' && lines && cart && encodeCart(cart) === before) {
      const keys = new Set(lines.map(lineKey));
      saveCart(cart.filter(line => !keys.has(lineKey(line))), store);
    }
    store.removeItem(key);
    store.removeItem(oldKey);
  } catch { /* A storage failure must not hide a payment or its downloads. */ }
}
