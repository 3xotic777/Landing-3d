import { colors, designFor, quoteFor, white } from './finishes.js';
import { resolveItem, validId } from './purchase.js';
import { decodeBasket, encodeBasket, lineLabel, maxBasketLines, resolveBasket } from './siesta-cart.js';
import { siestaId, siestaNumber } from './siesta.js';
import { decodeNameKey, isNameTag, nameId, nameKey, tagLabel } from './name-tag.js';

export const maxUnits = 99;
export const productId = line => line.number ? siestaId(line.number) : line.pieceId;
export const isFile = line => line.variant === 'digital';
export const cartLabel = line => line.number ? lineLabel(line) : line.label;
export const countLabel = n => n + (n === 1 ? ' artículo' : ' artículos');
export const cartKey = 'capa:carrito';
export const legacyKey = 'capa:llaveritos';

export function selectionFor(piece, finish, quantity = 1) {
  const { variant } = quoteFor(piece, finish);
  const row = { pieceId: piece.id, variant, quantity };
  if (variant === 'single' || variant === 'mix') row.slots = [...finish.slots];
  return row;
}

const codes = { single: 's', mix: 'm', design: 'd', painted: 'p', digital: 'f' };
const variants = Object.fromEntries(Object.entries(codes).map(([name, code]) => [code, name]));

// Only stable catalog IDs, selected options and quantities travel between pages.
// Keep accepting previously shared Modo Siesta links without reinterpreting them.
export function lineKey(line) {
  if (line?.number != null) return encodeBasket([{ ...line, quantity: 1 }])?.slice(0, -1) || null;
  if (line?.pieceId === nameId) return nameKey(line);
  if (!validId(line?.pieceId) || line.pieceId !== line.pieceId.toLowerCase() ||
      siestaNumber({ id: line.pieceId }) || !Object.hasOwn(codes, line.variant)) return null;
  const { slots, variant } = line;
  if (variant === 'single' || variant === 'mix') {
    if (!Array.isArray(slots) || slots.length < 1 || slots.length > (variant === 'mix' ? 4 : 1) ||
        new Set(slots).size !== slots.length ||
        !slots.every(n => Number.isInteger(n) && n >= 0 && n < colors.length)) return null;
  } else if (slots !== undefined) return null;
  return line.pieceId.replaceAll('-', '') + '-' + codes[variant] + (slots?.join('') || '') + '-';
}

export function encodeCart(lines) {
  if (!Array.isArray(lines) || !lines.length || lines.length > maxBasketLines) return null;
  const seen = new Set(), parts = [];
  let count = 0;
  for (const line of lines) {
    const k = lineKey(line);
    if (!k || seen.has(k) || !Number.isInteger(line.quantity) || line.quantity < 1 ||
        (isFile(line) && line.quantity !== 1)) return null;
    seen.add(k);
    count += line.quantity;
    if (count > maxUnits) return null;
    parts.push(k + line.quantity);
  }
  return parts.join('.');
}

export function decodeCart(value) {
  if (typeof value !== 'string' || !value || value.length > maxBasketLines * 42) return null;
  const parts = value.split('.');
  if (parts.length > maxBasketLines) return null;
  const lines = [];
  for (const part of parts) {
    if (part.startsWith('n')) {
      const tag = decodeNameKey(part);
      if (!tag) return null;
      lines.push(tag);
      continue;
    }
    if (part.length <= 6) {
      const animal = decodeBasket(part);
      if (!animal || animal.length !== 1) return null;
      lines.push(animal[0]);
      continue;
    }
    const match = /^([a-f0-9]{32})-([smdpf])([0-9]{0,4})-([1-9][0-9]?)$/.exec(part);
    if (!match) return null;
    const [, id, code, slots, qty] = match;
    const pieceId = id.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
    const line = { pieceId, variant: variants[code], quantity: Number(qty) };
    if (slots) line.slots = Array.from(slots, Number);
    lines.push(line);
  }
  return encodeCart(lines) === value ? lines : null;
}

export function addSelection(lines, selection) {
  const next = lines.map(line => ({ ...line }));
  const same = next.find(line => lineKey(line) === lineKey(selection));
  if (!same) next.push(selection);
  else if (isFile(same)) return { error: 'Este archivo ya está en tu carrito. Solo necesitas una copia.' };
  else same.quantity += selection.quantity;
  if (next.length > maxBasketLines)
    return { error: 'Puedes combinar hasta ' + maxBasketLines + ' variantes diferentes por pedido.' };
  if (!encodeCart(next)) return { error: 'Revisa las cantidades. El máximo es de 99 unidades por pedido.' };
  return { lines: next };
}

function resolveLine(line, piece) {
  if (!piece) return null;
  if (line.number) {
    const animal = resolveBasket([line], [piece])?.lines[0];
    if (!animal) return null;
    const quote = quoteFor(piece, line.white ? white() : { ...white(), design: designFor(piece) });
    return { ...animal, label: lineLabel(animal), size: quote.size, regularPrice: quote.regularPrice };
  }
  const { pieceId, variant, slots, quantity } = line;
  if (siestaNumber(piece)) return null;
  if (isNameTag(piece)) {
    const { name, style, base, letters, mark } = line;
    const { unitPrice, regularPrice, size } = quoteFor(piece, white());
    return { pieceId, variant, quantity, name, style, base, letters, mark,
      unitPrice, regularPrice, size, label: tagLabel(line), title: piece.title };
  }
  let quote;
  if (isFile(line)) {
    quote = resolveItem(piece, variant, null)?.quote;
    if (!quote) return null;
  } else {
    const design = designFor(piece);
    if (variant === 'single' || variant === 'mix') {
      if (design?.whiteBaseOnly && (variant !== 'single' || slots[0] !== 0)) return null;
      quote = quoteFor(piece, { mix: variant === 'mix', slots });
    } else {
      if (!design) return null;
      quote = quoteFor(piece, { ...white(), design });
    }
    if (quote.variant !== variant) return null;
  }
  const item = { pieceId, variant, quantity, title: piece.title, label: quote.label, size: quote.size,
    unitPrice: quote.unitPrice, regularPrice: quote.regularPrice ?? null };
  // Keep the selected colors as a compact string in the immutable order breakdown.
  if (slots) item.colors = slots.map(n => colors[n][0]).join(' · ');
  return item;
}

export function resolveCart(lines, pieces) {
  if (!encodeCart(lines) || !Array.isArray(pieces)) return null;
  const catalog = new Map(pieces.map(piece => [piece.id, piece]));
  const items = [], payable = [];
  let quantity = 0, subtotal = 0, regular = 0, digital = 0, physical = 0;
  for (const selection of lines) {
    const item = resolveLine(selection, catalog.get(productId(selection)));
    if (!item) return null;
    items.push(item);
    quantity += item.quantity;
    if (!item.unitPrice) continue;
    payable.push(selection);
    if (isFile(item)) digital++;
    else physical += item.quantity;
    subtotal += item.unitPrice * item.quantity;
    regular += item.regularPrice * item.quantity;
  }
  return { lines: items, payable, quantity, subtotal, regular, digital, physical,
    quoted: quantity - digital - physical };
}

export function cartUrl(lines) {
  if (!lines?.length) return null;
  const encoded = encodeCart(lines);
  if (!encoded) return null;
  // Keep personalized names out of server access logs and HTTP referrers.
  if (lines.some(line => line.variant === 'name')) return '/pago/#carrito=' + encoded;
  return '/pago/?' + (lines.every(line => line.number) ? 'llaveritos' : 'carrito') + '=' + encoded;
}

export function cartMessage(basket, money) {
  const list = basket.lines.map(item => item.quantity + ' × ' + item.title + ' · ' + cartLabel(item) +
    (item.unitPrice ? '' : ' (a cotizar)'));
  const intro = basket.quoted ? 'Hola, quiero cotizar este pedido.' : 'Hola, quiero pedir estos artículos.';
  return [intro, ...list, basket.subtotal ? 'Subtotal con precio publicado ' + money +
    (basket.physical ? ' antes del envío.' : '.') : ''].filter(Boolean).join('\n');
}
