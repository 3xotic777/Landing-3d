import { delivery, fileFor, isAttempt, resolveItem, totals, validId, validProof } from '../../../src/purchase.js';
import { siestaId, siestaNumber } from '../../../src/siesta.js';
import { basketQuantity, lineLabel, resolveBasket } from '../../../src/siesta-cart.js';
import { cartLabel, decodeCart, isFile, productId, resolveCart } from '../../../src/cart.js';

export const shop = 'https://capaco3d.com';
export const mpEndpoint = 'https://api.mercadopago.com';
export const validMpOrder = value => typeof value === 'string' && /^ORD[A-Z0-9]{10,50}$/.test(value);

export class PaymentError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

export function validateRequest(data) {
  if (!data || !isAttempt(data.attempt) || !validId(data.pieceId) ||
      data.consent !== true || !Number.isSafeInteger(data.expectedTotal))
    throw new PaymentError(422, 'invalid');
  if (data.variant === 'cart') {
    const lines = decodeCart(data.cart);
    if (!lines || data.lines !== undefined || data.color != null ||
        productId(lines[0]) !== data.pieceId || lines.some(line => line.variant === 'mix') ||
        lines.reduce((n, line) => n + line.quantity, 0) !== data.quantity ||
        !Array.isArray(data.prices) || data.prices.length !== lines.length ||
        !data.prices.every(price => Number.isSafeInteger(price) && price > 0) ||
        lines.every(isFile) !== (data.zone === 'digital') ||
        (lines.some(isFile) ? !validProof(data.claimHash) : data.claimHash != null) ||
        !cartDelivery(data)) throw new PaymentError(422, 'invalid');
    return lines;
  }
  if (data.cart !== undefined || data.prices !== undefined || !delivery(data) ||
      !totals(1, data.quantity, data.zone) ||
      (data.variant === 'digital' ? !validProof(data.claimHash) : data.claimHash != null))
    throw new PaymentError(422, 'invalid');
  if (data.variant === 'siesta') {
    if (data.color != null || basketQuantity(data.lines) !== data.quantity ||
        data.lines.some(line => Object.keys(line).length !== 4) ||
        siestaId(data.lines[0].number) !== data.pieceId) throw new PaymentError(422, 'invalid');
  } else if (data.lines !== undefined) throw new PaymentError(422, 'invalid');
}

function basketOrder(data, pieces) {
  const basket = resolveBasket(data.lines, pieces);
  if (!basket) throw new PaymentError(422, 'quote');
  const { lines, quantity, subtotal } = basket;
  const first = lines[0];
  const uniform = lines.every(line => line.unitPrice === first.unitPrice);
  // A selection with different promotional prices is billed as one set. Its
  // exact counts and prices live in items even when no integer average exists.
  const units = uniform ? quantity : 1;
  const price = uniform ? first.unitPrice : subtotal;
  const { shipping, total } = totals(price, units, data.zone);
  if (total !== data.expectedTotal) throw new PaymentError(409, 'price');
  const finish = lines.length === 1
    ? first.title.slice(0, 45) + ' · ' + lineLabel(first)
    : quantity + ' llaveros · ' + lines.length + ' variantes';
  return {
    id: data.attempt, piece_id: first.pieceId, title: 'Llaveros Modo Siesta', finish,
    size: '4 a 5 cm por llavero', items: lines, unit_price: price, quantity: units,
    zone: data.zone, shipping, total, customer: delivery(data), kind: 'physical',
    file_path: null, claim_hash: null,
  };
}

// Only an all-download selection is allowed to omit the address.
function cartDelivery(data) {
  return delivery({ ...data, variant: data.zone === 'digital' ? 'digital' : 'cart' });
}

function cartOrder(data, selections, pieces) {
  const basket = resolveCart(selections, pieces);
  if (!basket || basket.quoted) throw new PaymentError(422, 'quote');
  const { lines, subtotal, physical, digital } = basket;
  const amounts = totals(subtotal, 1, data.zone);
  if (!amounts || amounts.total !== data.expectedTotal ||
      lines.some((item, index) => item.unitPrice !== data.prices[index]))
    throw new PaymentError(409, 'price');
  const first = lines[0];
  const summary = [physical && (physical === 1 ? '1 pieza impresa' : physical + ' piezas impresas'),
    digital && (digital === 1 ? '1 archivo 3D' : digital + ' archivos 3D')].filter(Boolean).join(' · ');
  // Private, revision-specific paths are kept out of the staff-visible item list.
  const byId = new Map(pieces.map(piece => [piece.id, piece]));
  const paths = lines.filter(isFile).map(item => fileFor(byId.get(item.pieceId))?.path);
  if (paths.some(path => !path)) throw new PaymentError(422, 'file');
  return {
    id: data.attempt, piece_id: first.pieceId, kind: physical ? 'physical' : 'digital',
    title: lines.length === 1 ? first.title : 'Pedido de Capa a Capa 3D',
    finish: lines.length === 1 ? cartLabel(first) : summary,
    size: lines.length === 1 ? first.size : 'Ver detalle de artículos',
    items: lines, unit_price: subtotal, quantity: 1, zone: data.zone,
    shipping: amounts.shipping, total: amounts.total, customer: cartDelivery(data),
    file_path: null, download_paths: digital ? paths : null,
    claim_hash: digital ? data.claimHash : null,
  };
}

export function orderFrom(data, piece) {
  const selections = validateRequest(data);
  if (data.variant === 'cart') return cartOrder(data, selections, piece);
  if (data.variant === 'siesta') return basketOrder(data, piece);
  const item = piece?.id === data.pieceId && !siestaNumber(piece) && resolveItem(piece, data.variant, data.color);
  if (!item) throw new PaymentError(422, 'quote');
  const { unitPrice, label, size } = item.quote;
  const { shipping, total } = totals(unitPrice, data.quantity, data.zone);
  if (total !== data.expectedTotal) throw new PaymentError(409, 'price');
  return {
    id: data.attempt, piece_id: piece.id, title: piece.title, finish: label, size,
    unit_price: unitPrice, quantity: data.quantity, zone: data.zone, shipping, total,
    customer: delivery(data), kind: item.file ? 'digital' : 'physical',
    file_path: item.file?.path ?? null, claim_hash: item.file ? data.claimHash : null,
  };
}

export function paymentBody(order) {
  const result = shop + '/pago/?pedido=' + order.id;
  // Legacy keychain sets have no label and keep their original billing format.
  const items = order.items?.[0]?.label ? order.items.map(line => ({
    title: (line.title + ' · ' + line.label).slice(0, 120),
    description: isFile(line) ? 'Archivo descargable para impresión 3D, sin envío'
      : [line.size, 'Impresión 3D en Colombia'].filter(Boolean).join(' · '),
    quantity: line.quantity, unit_price: String(line.unitPrice),
  })) : [{
    title: order.title + ' · ' + order.finish,
    description: order.kind === 'digital' ? 'Archivo descargable para impresión 3D, sin envío' :
      order.size + ' · Impresión 3D en Colombia',
    quantity: order.quantity,
    unit_price: String(order.unit_price),
  }];
  if (order.shipping) items.push({
    title: 'Envío nacional', quantity: 1, unit_price: String(order.shipping),
  });
  return {
    type: 'online', processing_mode: 'manual', external_reference: order.id,
    total_amount: String(order.total), payer: { email: order.customer.email }, items,
    config: { online: {
      success_url: result, pending_url: result, failure_url: result, auto_return: 'all',
    } },
  };
}

export function validCheckout(link, id) {
  try {
    const url = new URL(link);
    return url.origin === 'https://www.mercadopago.com.co' && !url.username && !url.password &&
      url.pathname.startsWith('/checkout/') && url.searchParams.get('order_id') === id;
  } catch { return false; }
}

function pesos(value) {
  if (!/^\d+(?:\.0{1,2})?$/.test(String(value))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

// Only a fresh authenticated reply from Mercado Pago may authorize production of a piece.
export function paymentState(order, remote, seller) {
  if (!remote || !validMpOrder(remote.id) || remote.id !== order.mp_order_id ||
      remote.type !== 'online' || remote.processing_mode !== 'manual' ||
      remote.external_reference !== order.id || String(remote.user_id) !== seller ||
      order.mp_seller_id !== seller || remote.currency !== 'COP' || remote.country_code !== 'COL' ||
      pesos(remote.total_amount) !== order.total || !Number.isFinite(Date.parse(remote.last_updated_date)))
    throw new PaymentError(502, 'mismatch');

  switch (remote.status) {
    case 'processed':
      if (remote.status_detail === 'partially_refunded') return 'partial';
      return remote.status_detail === 'accredited' && pesos(remote.total_paid_amount) === order.total
        ? 'paid' : 'review';
    case 'created': return 'created';
    case 'processing':
    case 'action_required': return 'pending';
    case 'failed': return 'failed';
    case 'canceled': return 'canceled';
    case 'refunded': return 'refunded';
    default: return 'review';
  }
}

// JSONB may return object keys in a different order after saving the selection.
function sameItems(existing, next) {
  if (existing == null || next == null) return existing == null && next == null;
  return Array.isArray(existing) && existing.length === next.length &&
    next.every((line, i) => Object.keys(line).every(key => existing[i]?.[key] === line[key]));
}

export function samePurchase(existing, next) {
  return ['id','piece_id','title','finish','size','unit_price','quantity','zone','shipping','total',
    'kind','file_path','claim_hash']
    .every(k => existing[k] === next[k]) && sameItems(existing.items, next.items) &&
    JSON.stringify(existing.download_paths ?? null) === JSON.stringify(next.download_paths ?? null) &&
    Object.keys(next.customer).every(k => existing.customer?.[k] === next.customer[k]);
}

export function redirectFor(existing, next) {
  if (!samePurchase(existing, next)) throw new PaymentError(409, 'conflict');
  if (existing.status !== 'created') return { reference: existing.id };
  if (!validCheckout(existing.checkout_url, existing.mp_order_id)) throw new PaymentError(502, 'mismatch');
  return { reference: existing.id, checkout: existing.checkout_url };
}
