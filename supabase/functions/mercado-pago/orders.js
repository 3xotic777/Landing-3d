import { delivery, isAttempt, resolveItem, totals, validId, validProof } from '../../../src/purchase.js';
import { siestaId, siestaNumber } from '../../../src/siesta.js';
import { basketQuantity, lineLabel, resolveBasket } from '../../../src/siesta-cart.js';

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
      data.consent !== true || !delivery(data) || !Number.isSafeInteger(data.expectedTotal) ||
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

export function orderFrom(data, piece) {
  validateRequest(data);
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
  const items = [{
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
    Object.keys(next.customer).every(k => existing.customer?.[k] === next.customer[k]);
}

export function redirectFor(existing, next) {
  if (!samePurchase(existing, next)) throw new PaymentError(409, 'conflict');
  if (existing.status !== 'created') return { reference: existing.id };
  if (!validCheckout(existing.checkout_url, existing.mp_order_id)) throw new PaymentError(502, 'mismatch');
  return { reference: existing.id, checkout: existing.checkout_url };
}
