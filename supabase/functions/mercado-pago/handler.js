import { fingerprint, isAttempt, validProof } from '../../../src/purchase.js';
import { publishableKey } from '../../../src/catalog-data.js';
import { preparationFor, preparationForOrder } from '../../../src/finishes.js';
import { isFile, productId } from '../../../src/cart.js';
import {
  mpEndpoint, orderFrom, paymentBody, PaymentError, paymentState, redirectFor, shop,
  validCheckout, validMpOrder, validateRequest,
} from './orders.js';

const headers = {
  'Access-Control-Allow-Origin': shop,
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const reply = (data, status = 200) => Response.json(data, { status, headers });

async function jsonBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || ''))
    throw new PaymentError(415, 'invalid');
  const limit = 8192;
  if (!req.body || Number(req.headers.get('content-length')) > limit) throw new PaymentError(413, 'invalid');
  const reader = req.body.getReader();
  const bytes = new Uint8Array(limit);
  let count = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (count + value.length > limit) {
      await reader.cancel();
      throw new PaymentError(413, 'invalid');
    }
    bytes.set(value, count);
    count += value.length;
  }
  try { return JSON.parse(new TextDecoder().decode(bytes.subarray(0, count))); }
  catch { throw new PaymentError(400, 'invalid'); }
}

function checkWebhook(request, url, signature, secret) {
  const id = url.searchParams.get('data.id');
  const xSignature = request.headers.get('x-signature');
  const xRequestId = request.headers.get('x-request-id');
  if (!secret || !id || !xSignature || !xRequestId || url.searchParams.getAll('data.id').length !== 1) {
    if (id && validMpOrder(id.toUpperCase())) console.warn('Mercado Pago webhook: missing signature fields');
    throw new PaymentError(401, 'signature');
  }
  try {
    // Orders can send an uppercase ID in the URL but sign the lowercase form.
    // The Node SDK uses dataId verbatim. Both encodings must pass the full signature check.
    const canonical = validMpOrder(id.toUpperCase()) ? id.toLowerCase() : id;
    try {
      signature.validate({ xSignature, xRequestId, dataId: canonical, secret });
    } catch (error) {
      if (error?.reason !== 'SignatureMismatch' || canonical === id) throw error;
      signature.validate({ xSignature, xRequestId, dataId: id, secret });
    }
    // The Orders documentation also shows millisecond timestamps. The SDK's optional
    // tolerance assumes seconds. Verify the unmodified signature first, then its age.
    const fields = xSignature.split(',').map(s => s.trim()).filter(s => /^ts\s*=/i.test(s));
    const stamp = fields.length === 1 && /^ts=(\d{10}(?:\d{3})?)$/.exec(fields[0])?.[1];
    if (!stamp || Math.abs(Date.now() - Number(stamp) * (stamp.length === 10 ? 1000 : 1)) > 600000)
      throw new Error('timestamp');
  } catch (error) {
    const reason = error?.reason === 'SignatureMismatch' ? 'signature mismatch'
      : error?.message === 'timestamp' ? 'invalid timestamp' : 'invalid signature format';
    console.warn('Mercado Pago webhook:', reason);
    throw new PaymentError(401, 'signature');
  }
  return id.toUpperCase();
}

export function createHandler({ store, token, secret, seller, signature, fetcher = fetch }) {
  const configured = Boolean(token && !token.startsWith('TEST-') && secret && /^[1-9]\d+$/.test(seller || ''));
  let checkedUntil = 0;
  const recent = new Map();
  function limited(req, route) {
    const ip = req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const key = route + ':' + ip;
    const now = Date.now();
    if (recent.size > 2048) for (const [k, v] of recent) if (v.until < now) recent.delete(k);
    if (recent.size > 8192) return true;
    if (!recent.has(key) || recent.get(key).until < now) recent.set(key, { until: now + 60000, n: 0 });
    return ++recent.get(key).n > (route === 'checkout' ? 10 : 60);
  }

  async function mercado(path, body, id) {
    const auth = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
    const opts = { method: body ? 'POST' : 'GET', headers: auth, redirect: 'error', signal: AbortSignal.timeout(12500) };
    if (body) {
      auth['Content-Type'] = 'application/json';
      auth['X-Idempotency-Key'] = id;
      opts.body = JSON.stringify(body);
    }
    const res = await fetcher(mpEndpoint + path, opts);
    if (!res.ok) {
      console.error('Mercado Pago', body ? 'crear' : 'consultar', res.status, res.headers.get('x-request-id') || '');
      throw new PaymentError(502, 'provider');
    }
    return res.json();
  }

  async function ready() {
    if (!configured) return false;
    if (checkedUntil > Date.now()) return true;
    const user = await mercado('/users/me');
    if (String(user.id) !== seller || user.site_id !== 'MCO' || user.tags?.includes('test_user')) return false;
    checkedUntil = Date.now() + 300000;
    return true;
  }

  async function checkout(data) {
    const cart = validateRequest(data);
    if (!await ready()) throw new PaymentError(503, 'unavailable');
    const lines = cart || data.lines;
    const selection = lines
      ? await store.pieces([...new Set(lines.map(productId))])
      : await store.piece(data.pieceId);
    const order = orderFrom(data, selection);
    const previous = await store.byId(order.id);
    if (previous) return redirectFor(previous, order);
    const paths = order.download_paths || (order.file_path ? [order.file_path] : []);
    // Verify every ZIP before creating the charge, without a burst of 80 requests.
    for (let i = 0; i < paths.length; i += 8) {
      const available = await Promise.all(paths.slice(i, i + 8).map(path => store.fileExists(path)));
      if (!available.every(Boolean)) throw new PaymentError(503, 'file');
    }
    const remote = await mercado('/v1/orders', paymentBody(order), order.id);
    if (!validCheckout(remote.checkout_url, remote.id)) throw new PaymentError(502, 'mismatch');
    order.mp_order_id = remote.id;
    order.mp_seller_id = seller;
    order.mp_updated_at = remote.last_updated_date;
    order.checkout_url = remote.checkout_url;
    order.status = paymentState(order, remote, seller);
    return redirectFor(await store.save(order), order);
  }

  async function refresh(row) {
    if (!validMpOrder(row.mp_order_id) || row.mp_seller_id !== seller) throw new PaymentError(502, 'mismatch');
    const remote = await mercado('/v1/orders/' + row.mp_order_id);
    const state = paymentState(row, remote, seller);
    if (Date.parse(remote.last_updated_date) < Date.parse(row.mp_updated_at)) throw new PaymentError(502, 'stale');
    if (state === row.status && Date.parse(remote.last_updated_date) === Date.parse(row.mp_updated_at)) return row;
    const current = await store.update(row, state, remote.last_updated_date);
    if (!current || current.status !== state) throw new PaymentError(502, 'stale');
    return current;
  }

  return async function handle(req) {
    try {
      const url = new URL(req.url);
      const route = url.pathname.split('/').pop();
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      if (route === 'webhook' && req.method === 'POST') {
        const id = checkWebhook(req, url, signature, secret);
        const event = await jsonBody(req);
        if (event?.type !== 'order' || event.live_mode !== true || !validMpOrder(id)) return reply({ ok: true });
        if (String(event.data?.id).toUpperCase() !== id || String(event.user_id) !== seller)
          throw new PaymentError(400, 'mismatch');
        if (!configured) throw new PaymentError(503, 'unavailable');
        const row = await store.byPayment(id);
        if (row) await refresh(row);
        return reply({ ok: true });
      }
      // The publishable key identifies the storefront, not a customer. No route returns contact data.
      if (req.headers.get('origin') !== shop || req.headers.get('apikey') !== publishableKey)
        throw new PaymentError(403, 'forbidden');
      if (route === 'config' && req.method === 'GET') return reply({ enabled: await ready() });
      if (req.method !== 'POST' || !['checkout', 'estado', 'descarga'].includes(route)) return reply({ error: 'route' }, 405);
      if (limited(req, route)) throw new PaymentError(429, 'limited');
      if (!configured) throw new PaymentError(503, 'unavailable');
      const data = await jsonBody(req);
      if (route === 'checkout') return reply(await checkout(data));
      if (!isAttempt(data?.reference)) throw new PaymentError(400, 'invalid');
      const row = await store.byId(data.reference);
      if (!row) throw new PaymentError(404, 'not_found');
      const ownsDownloads = Boolean(row.claim_hash && validProof(data.proof) &&
        await fingerprint(data.proof) === row.claim_hash);
      if (route === 'descarga') {
        const index = data.index === undefined ? 0 : data.index;
        const paths = row.download_paths || (row.kind === 'digital' && row.file_path ? [row.file_path] : []);
        if (!ownsDownloads || !Number.isInteger(index) || index < 0 || index >= paths.length || !paths[index])
          throw new PaymentError(403, 'forbidden');
        const verified = await refresh(row);
        if (verified.status !== 'paid') throw new PaymentError(403, 'unpaid');
        return reply({ url: await store.sign(paths[index]) });
      }
      const fresh = await refresh(row);
      const result = { reference: fresh.id, total: fresh.total, status: fresh.status,
        kind: fresh.kind, title: fresh.title };
      if (fresh.kind === 'physical' && fresh.status === 'paid') {
        const preparation = fresh.items?.length ? preparationForOrder(fresh.items) : preparationFor({ id: fresh.piece_id });
        if (preparation === 'sculpture' || preparation === 'warriors') result.preparation = preparation;
        if (preparation === 'shelf') result.shelf = true;
      }
      if (fresh.download_paths?.length) {
        result.hasDownloads = true;
        if (ownsDownloads && fresh.status === 'paid')
          result.files = fresh.items.filter(isFile).map(item => item.title);
      }
      return reply(result);
    } catch (error) {
      if (error instanceof PaymentError) return reply({ error: error.message }, error.status);
      return reply({ error: 'unavailable' }, 503);
    }
  };
}
