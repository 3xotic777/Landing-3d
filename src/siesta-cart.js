import { designFor, initialFinish, quoteFor, white } from './finishes.js';
import { isSiestaNumber, siestaId, siestaNumber } from './siesta.js';

// shop_orders.items accepts up to 80 different selections per order.
export const maxBasketLines = 80;

export const lineLabel = line => (line.fixed ? 'Fijo' : 'Articulado') +
  (line.white ? ' · Blanco' : ' · A color');
export const lineAmount = line => line.quantity * line.unitPrice;

// The same animal can appear in all four variants. Identical variants share a quantity.
const code = line => String(line.number).padStart(2, '0') +
  (line.fixed ? 'f' : 'a') + (line.white ? 'b' : 'c');

export function basketQuantity(lines) {
  if (!Array.isArray(lines) || !lines.length || lines.length > maxBasketLines) return null;
  const seen = new Set();
  let total = 0;
  for (const line of lines) {
    if (!line || !isSiestaNumber(line.number) ||
        typeof line.fixed !== 'boolean' || typeof line.white !== 'boolean' ||
        !Number.isInteger(line.quantity) || line.quantity < 1) return null;
    const key = code(line);
    if (seen.has(key)) return null;
    seen.add(key);
    total += line.quantity;
    if (total > 99) return null;
  }
  return total;
}

// Only the selection travels in the URL. Example: 01ac2.02fb1
export function encodeBasket(lines) {
  if (!basketQuantity(lines)) return null;
  return lines.map(line => code(line) + line.quantity).join('.');
}

export function decodeBasket(value) {
  if (typeof value !== 'string' || value.length > maxBasketLines * 7) return null;
  const lines = [];
  for (const part of value.split('.')) {
    const match = /^(\d{2})([af])([bc])([1-9]\d?)$/.exec(part);
    if (!match) return null;
    lines.push({
      number: Number(match[1]), fixed: match[2] === 'f',
      white: match[3] === 'b', quantity: Number(match[4]),
    });
  }
  return basketQuantity(lines) ? lines : null;
}

export function resolveBasket(lines, pieces) {
  const quantity = basketQuantity(lines);
  if (!quantity || !Array.isArray(pieces)) return null;
  const byId = new Map(pieces.map(piece => [piece.id, piece]));
  const items = [];
  let subtotal = 0;
  for (const { number, fixed, white: plain, quantity: units } of lines) {
    const piece = byId.get(siestaId(number));
    if (!piece || siestaNumber(piece) !== number) return null;
    const finish = plain ? white() : initialFinish(designFor(piece), piece);
    if (!plain && !finish.design) return null;
    const { unitPrice } = quoteFor(piece, finish);
    if (!unitPrice) return null;
    const item = {
      number, fixed, white: plain, quantity: units,
      title: piece.title, unitPrice, pieceId: piece.id,
    };
    items.push(item);
    subtotal += lineAmount(item);
  }
  return { lines: items, quantity, subtotal };
}
