import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { WebhookSignatureValidator } from 'mercadopago';
import { publishableKey } from '../src/catalog-data.js';
import { white, quoteFor, deliveryWindow } from '../src/finishes.js';
import files from '../src/print-files.json' with { type: 'json' };
import engineering from '../src/engineering.json' with { type: 'json' };
import {
  bogota, delivery, fileFor, fingerprint, purchaseUrl, resolveItem, totals,
} from '../src/purchase.js';
import { createHandler } from '../supabase/functions/mercado-pago/handler.js';
import {
  mpEndpoint, orderFrom, paymentBody, paymentState, shop, validCheckout,
} from '../supabase/functions/mercado-pago/orders.js';

const name = 'motor-nema-17';
const piece = { id: files[name].id, sectionSlug: 'ingenieria', model: 'giro/' + name, title: 'Soporte NEMA 17' };
const standard = {
  attempt: randomUUID(), pieceId: piece.id, consent: true, variant: 'single', color: 'Azul',
  name: 'Cliente de prueba', email: 'comprador@example.test', phone: '+57 300 000 0000',
  address: 'Calle de prueba 123', quantity: 2, zone: 'bogota', expectedTotal: 38000,
};
const proof = '3d'.repeat(32);
const digital = { attempt: randomUUID(), pieceId: piece.id, consent: true, variant: 'digital',
  name: standard.name, email: standard.email, quantity: 1, expectedTotal: 8000, zone: 'digital',
  claimHash: await fingerprint(proof) };
const seller = '1234567';
const mpid = 'ORD01KS5AJ6HTK2HRQ3XJ3C2JCKP9';
const checkout = 'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=' + mpid;
const webhookKey = 'example-webhook-key';

test('El archivo digital corresponde a la ficha exacta y nunca reemplaza un acabado', () => {
  assert.equal(Object.keys(files).length, 124);
  assert.equal(new Set(Object.values(files).map(f => f.id)).size, 124);
  assert.equal(Object.values(files).filter(f => f.kit).length, 6);
  for (const [key, file] of Object.entries(files)) {
    const p = { id: file.id, model: 'giro/' + key };
    if (key === 'angel-del-ocaso') assert.equal(file.price, 70000);
    else assert.ok(file.price >= 5000 && file.price <= 25000 && file.price % 1000 === 0);
    assert.ok(file.bytes > 0 && file.bytes <= 48 * 1024 * 1024);
    assert.match(file.revision, /^[0-9a-f]{20}$/);
    if (key === 'xenomorfo' || key === 'predator') {
      assert.equal(file.format, '3MF');
      assert.match(file.projects, /SPARKX i7/);
      assert.match(file.contents, /guía/);
      assert.doesNotMatch(file.contents, /STL/);
    } else if (file.kit) {
      assert.equal(file.format, '3MF');
      assert.match(file.projects, /SPARKX i7/);
    } else assert.ok(['STL', 'STL + 3MF'].includes(file.format));
    assert.equal(resolveItem(p, 'digital', null).quote.unitPrice, file.price);
    assert.equal(fileFor({ ...p, id: randomUUID() }), null);
    assert.equal(resolveItem(p, 'digital', 'Blanco'), null);
  }
  assert.equal(fileFor({ ...piece, model: 'giro/carcasa-pixel-rush' }), null);
  for (const key of Object.keys(engineering)) {
    const p = { ...piece, id: files[key].id, model: 'giro/' + key };
    assert.ok(fileFor(p));
    assert.ok(quoteFor(p, white()).unitPrice >= 9000);
    assert.equal(resolveItem(p, 'design', null), null);
    assert.equal(purchaseUrl(p, { mix: true, slots: [3] }), null);
  }
  assert.match(purchaseUrl(piece, { mix: false, slots: [3] }), /acabado=single&color=Azul/);
  const painted = { ...piece, model: 'giro/link-bosque', sectionSlug: 'videojuegos' };
  assert.equal(resolveItem(painted, 'design', null), null);
  assert.equal(resolveItem(painted, 'painted', null).quote.unitPrice, 186000);
});

test('El servidor usa tarifas propias, cobra un solo envío y valida destino e impuestos', () => {
  assert.deepEqual(totals(19000, 2, 'bogota'), { subtotal: 38000, shipping: 0, total: 38000 });
  const order = orderFrom({ ...standard, shipping: 1, unit_price: 2, total: 1 }, piece);
  assert.equal(order.customer.city, bogota);
  assert.equal(order.total, 38000);
  assert.equal(order.kind, 'physical');
  assert.equal(order.claim_hash, null);
  assert.equal(paymentBody(order).items.length, 1);
  const national = { ...standard, zone: 'national', department: 'Cundinamarca', city: 'Soacha', expectedTotal: 48000 };
  assert.equal(delivery(national).city, 'Soacha');
  const outside = orderFrom(national, piece);
  assert.equal(outside.shipping, 10000);
  const mp = paymentBody(outside);
  assert.match(mp.items[0].description, /Impresión 3D en Colombia/);
  assert.equal(mp.total_amount, '48000');
  assert.equal(mp.items.length, 2);
  assert.equal(mp.items.reduce((sum, i) => sum + i.quantity * Number(i.unit_price), 0), outside.total);
  assert.equal(mp.config.online.pending_url, shop + '/pago/?pedido=' + outside.id);
  assert.equal(delivery({ ...national, city: 'Bogotá D.C.' }), null);
  assert.equal(delivery({ ...national, department: 'Extranjero' }), null);
  for (const changes of [{ quantity: 0 }, { quantity: 1.1 }, { quantity: '2' }, { quantity: 100 },
    { phone: '123' }, { address: '' }, { city: 'Soacha' }, { zone: 'digital' }, { color: 'Rojo' },
    { expectedTotal: 1 }, { consent: false }, { variant: 'mix' }, { variant: 'design' }, { variant: 'painted' }]) {
    assert.throws(() => orderFrom({ ...standard, ...changes }, piece));
  }
});

test('Una descarga solo se puede cobrar una vez, con la tarifa digital y sin pedir domicilio', () => {
  const order = orderFrom({ ...digital, address: 'No conservar', phone: '1234', file_path: 'ajeno.zip' }, piece);
  assert.deepEqual(order.customer, { name: digital.name, email: digital.email });
  assert.equal(order.file_path, fileFor(piece).path);
  assert.equal(order.shipping, 0);
  assert.equal(order.total, 8000);
  const body = paymentBody(order);
  assert.equal(body.items.length, 1);
  assert.doesNotMatch(JSON.stringify(body), /claim_hash|\.zip|3d3d3d/);
  assert.equal(body.external_reference, digital.attempt);
  for (const changes of [{ quantity: 2 }, { zone: 'bogota' }, { color: 'Lila' }, { claimHash: 'clave' },
    { claimHash: null }, { expectedTotal: 0 }, { pieceId: randomUUID() }])
    assert.throws(() => orderFrom({ ...digital, ...changes }, piece));
});

function remote(order, status = 'created', extra = {}) {
  return { type: 'online', processing_mode: 'manual', id: mpid, user_id: seller, country_code: 'COL',
    currency: 'COP', status, status_detail: status === 'processed' ? 'accredited' : status,
    total_amount: order.total + '.00', total_paid_amount: status === 'processed' ? String(order.total) : '0',
    last_updated_date: '2026-12-22T15:12:00.000Z', external_reference: order.id,
    checkout_url: checkout, ...extra };
}

test('Se exige una respuesta autenticada de la orden, el vendedor, la moneda y el importe correctos', () => {
  const order = { ...orderFrom(digital, piece), mp_order_id: mpid, mp_seller_id: seller };
  const paid = remote(order, 'processed');
  assert.equal(paymentState(order, paid, seller), 'paid');
  for (const change of [{ currency: 'USD' }, { country_code: 'ARG' }, { total_amount: '8001' },
    { external_reference: randomUUID() }, { user_id: '345' }, { id: 'ORD9999999999999' }])
    assert.throws(() => paymentState(order, { ...paid, ...change }, seller));
  assert.equal(paymentState(order, { ...paid, total_paid_amount: '0' }, seller), 'review');
  assert.equal(paymentState(order, { ...paid, status_detail: 'partially_refunded' }, seller), 'partial');
  for (const [raw, status] of Object.entries({ processing: 'pending', refunded: 'refunded',
    failed: 'failed', canceled: 'canceled', action_required: 'pending', unknown: 'review' }))
    assert.equal(paymentState(order, remote(order, raw), seller), status);
  assert.ok(validCheckout(checkout, mpid));
  assert.ok(!validCheckout(checkout.replace('.co/', '.co.example.test/'), mpid));
  assert.ok(!validCheckout(checkout, 'ORD99999999999999'));
});

function system({ token = 'example-live-token', country = 'MCO', present = true, product = piece } = {}) {
  const state = { row: null, charges: 0, signings: 0, status: 'created', gets: 0 };
  const store = {
    piece: async id => id === product.id ? product : null,
    byId: async id => state.row?.id === id ? state.row : null,
    byPayment: async id => id === mpid ? state.row : null,
    fileExists: async path => present && path === fileFor(product).path,
    save: async order => state.row = structuredClone(order),
    update: async (row, status, date) => state.row = { ...row, status, mp_updated_at: date },
    sign: async path => {
      assert.equal(path, fileFor(product).path);
      state.signings++;
      return 'https://files.example.test/temporal';
    },
  };
  const handle = createHandler({ store, token, secret: webhookKey, seller, signature: WebhookSignatureValidator,
    fetcher: async (url, opts) => {
      assert.equal(opts.headers.Authorization, 'Bearer ' + token);
      if (url === mpEndpoint + '/users/me') return Response.json({ id: seller, site_id: country });
      if (opts.method === 'POST') {
        state.charges++;
        const incoming = JSON.parse(opts.body);
        assert.equal(opts.headers['X-Idempotency-Key'], incoming.external_reference);
        return Response.json(remote({ total: incoming.total_amount, id: incoming.external_reference }));
      }
      assert.equal(url, mpEndpoint + '/v1/orders/' + mpid);
      state.gets++;
      return Response.json(remote(state.row, state.status, state.patch));
    } });
  async function request(route, body, headers = {}) {
    const res = await handle(new Request('https://api.example.test/mercado-pago/' + route, {
      method: body ? 'POST' : 'GET', headers: { origin: shop, apikey: publishableKey, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    }));
    return { code: res.status, data: await res.json() };
  }
  return { state, request };
}

test('Áurea y Nácar ofrecen 10 a 20 días hábiles en los dos acabados, el carrito, el pago y Google', async () => {
  const { preparationFor, preparationForOrder } = await import('../src/finishes.js');
  const { physicalOffer } = await import('../src/product-offer.js');
  for (const [id, model, title] of [
    ['03b621d4-4faa-4d2a-890e-f88430dfd40d', 'giro/nacar-reina-biomecanica', 'Nácar'],
    ['ff2220fa-330f-4568-9580-68d83eccba11', 'giro/aurea-angel-biomecanico', 'Áurea'],
  ]) {
    const product = { id, model, title };
    assert.equal(preparationFor({ model }), 'sculpture');
    for (const variant of ['single', 'design']) {
      const color = variant === 'single' ? 'Blanco' : undefined;
      const { quote } = resolveItem(product, variant, color);
      const times = physicalOffer('https://capaco3d.com/', quote).shippingDetails.deliveryTime;
      assert.equal(times.handlingTime.minValue, 8);
      assert.equal(times.handlingTime.maxValue, 15);
      assert.equal(times.transitTime.minValue, 2);
      assert.equal(times.transitTime.maxValue, 5);
      assert.ok(quote.note.includes('10 a 20 días hábiles'));
      const line = { variant, pieceId: id, unitPrice: quote.unitPrice };
      assert.equal(preparationForOrder([{ pieceId: piece.id }, line]), 'sculpture');
      assert.equal(preparationForOrder([{ ...line, variant: 'digital' }]), 'standard');
      assert.equal(preparationForOrder([{ ...line, unitPrice: null }]), 'standard');
      const shelf = { pieceId: '1eb0260e-933e-43f5-b40c-8fbc50d07427' };
      assert.equal(preparationForOrder([shelf, line]), 'shelf');
      assert.equal(preparationForOrder([line, shelf]), 'shelf');
      assert.equal(preparationForOrder([line, { ...shelf, variant: 'digital' }]), 'sculpture');
      const { request, state } = system({ product });
      const input = { ...standard, attempt: randomUUID(), pieceId: id, variant, color, quantity: 1,
        expectedTotal: quote.unitPrice };
      assert.equal((await request('checkout', input)).code, 200);
      state.status = 'processed';
      const reference = { reference: input.attempt };
      const order = (await request('estado', reference)).data;
      assert.equal(order.status, 'paid');
      assert.equal(order.shelf, undefined);
      assert.equal(order.preparation, 'sculpture');
      assert.deepEqual(deliveryWindow(order.preparation), quote.delivery);
      state.row.items = [{ pieceId: piece.id }, line];
      assert.equal((await request('estado', reference)).data.preparation, 'sculpture');
      state.row.items.push(shelf);
      const mixed = (await request('estado', reference)).data;
      assert.equal(mixed.shelf, true);
      assert.equal(mixed.preparation, undefined);
    }
  }
});

test('La confirmación distingue pedidos con repisa aunque aparezca como segundo artículo', async () => {
  const shelfId = '1eb0260e-933e-43f5-b40c-8fbc50d07427';
  for (const mixed of [false, true]) {
    const product = mixed ? piece : { id: shelfId, title: 'Fortaleza', model: 'giro/repisa-fortaleza' };
    const { request, state } = system({ product });
    const input = mixed ? standard : { ...standard, pieceId: shelfId, color: 'Blanco',
      quantity: 1, expectedTotal: resolveItem(product, 'single', 'Blanco').quote.unitPrice };
    assert.equal((await request('checkout', input)).code, 200);
    const ref = { reference: input.attempt };
    state.status = 'processed';
    if (mixed) {
      assert.equal((await request('estado', ref)).data.shelf, undefined);
      state.row.items = [{ pieceId: piece.id }, { pieceId: shelfId, variant: 'design' }];
    }
    const response = (await request('estado', ref)).data;
    assert.equal(response.status, 'paid');
    assert.equal(response.shelf, true);
    assert.equal(response.items, undefined);
  }
});

test('Ángel del ocaso distingue las dos piezas físicas de la descarga privada', async () => {
  const angel = { id: files['angel-del-ocaso'].id, sectionSlug: 'personajes',
    model: 'giro/angel-del-ocaso', title: 'Ángel del ocaso' };
  const choice = { ...standard, pieceId: angel.id, quantity: 1, color: 'Blanco', expectedTotal: 100000 };
  const decorated = { ...choice, color: null, variant: 'design', expectedTotal: 190000 };
  const archive = { ...digital, pieceId: angel.id, expectedTotal: 70000 };
  for (const input of [choice, decorated]) {
    const item = resolveItem(angel, input.variant, input.color);
    const url = new URL(purchaseUrl(angel, item.finish), shop);
    assert.equal(url.searchParams.get('acabado'), input.variant);
    assert.equal(url.searchParams.get('color'), input.color);
    for (const fee of [0, 10000]) {
      const data = fee ? { ...input, zone: 'national', department: 'Bolívar', city: 'Cartagena',
        expectedTotal: input.expectedTotal + fee } : input;
      const o = orderFrom(data, angel);
      assert.equal(o.shipping, fee);
      assert.equal(o.file_path, null);
      assert.equal(o.unit_price, input.expectedTotal);
      assert.equal(paymentBody(o).total_amount, String(input.expectedTotal + fee));
    }
  }
  assert.equal(resolveItem(angel, 'single', 'Negro'), null);
  assert.equal(resolveItem(angel, 'mix'), null);
  assert.throws(() => orderFrom({ ...choice, expectedTotal: 110000 }, angel), /price/);
  assert.throws(() => orderFrom({ ...decorated, expectedTotal: 70000 }, angel), /price/);
  const { request, state } = system({ product: angel });
  assert.equal((await request('checkout', archive)).data.checkout, checkout);
  assert.equal(state.row.total, 70000);
  assert.equal(state.row.shipping, 0);
  assert.equal(state.row.file_path, fileFor(angel).path);
  const claim = { reference: archive.attempt, proof };
  assert.equal((await request('descarga', claim)).code, 403);
  state.status = 'processed';
  assert.equal((await request('descarga', claim)).code, 200);
  state.status = 'refunded';
  assert.equal((await request('descarga', claim)).code, 403);
  assert.equal(state.signings, 1);
});

test('Si la cuenta o el archivo no están listos no hay cobros', async () => {
  for (const opts of [{ token: '' }, { token: 'TEST-dummy' }, { country: 'MLA' }]) {
    const { request, state } = system(opts);
    assert.equal((await request('config')).data.enabled, false);
    assert.equal((await request('checkout', digital)).code, 503);
    assert.equal(state.charges, 0);
  }
  const { request, state } = system({ present: false });
  assert.equal((await request('checkout', digital)).data.error, 'file');
  assert.equal(state.charges, 0);
});

test('Reintentar conserva la orden y la clave. El enlace exige aprobación reciente y deja de emitirse ante devolución', async () => {
  const { state, request } = system();
  assert.equal((await request('config')).data.enabled, true);
  assert.equal((await request('checkout', digital, { origin: 'https://fake.example.test' })).code, 403);
  assert.equal((await request('checkout', digital)).data.checkout, checkout);
  assert.equal((await request('checkout', digital)).data.checkout, checkout);
  assert.equal((await request('checkout', { ...digital, claimHash: 'e'.repeat(64) })).code, 409);
  assert.equal(state.charges, 1);
  const data = { reference: digital.attempt, proof };
  assert.equal((await request('descarga', { ...data, status: 'paid' })).code, 403);
  state.status = 'processed';
  assert.equal((await request('descarga', { reference: digital.attempt })).code, 403);
  assert.equal((await request('descarga', { ...data, proof: '1'.repeat(64) })).code, 403);
  assert.equal(state.signings, 0);
  const status = (await request('estado', data)).data;
  assert.equal(status.status, 'paid');
  assert.deepEqual(Object.keys(status).sort(), ['kind', 'reference', 'status', 'title', 'total']);
  assert.ok((await request('descarga', data)).data.url);
  assert.equal(state.signings, 1);
  state.status = 'refunded';
  assert.equal((await request('descarga', data)).code, 403);
  assert.equal(state.signings, 1);
  assert.equal(state.row.status, 'refunded');
});

test('Las notificaciones firmadas desencadenan una consulta independiente. Una entrega física nunca autoriza archivos', async () => {
  const { state, request } = system();
  await request('checkout', standard);
  const body = { type: 'order', user_id: seller, data: { id: mpid }, live_mode: true, action: 'order.processed' };
  const id = mpid.toLowerCase();
  const path = 'webhook?data.id=' + id;
  assert.equal((await request(path, body)).code, 401);
  assert.equal(state.gets, 0);
  const ts = String(Math.floor(Date.now() / 1000)), requestId = randomUUID();
  const mac = createHmac('sha256', webhookKey).update('id:' + id + ';request-id:' + requestId + ';ts:' + ts + ';').digest('hex');
  const headers = { 'x-signature': 'ts=' + ts + ',v1=' + mac, 'x-request-id': requestId };
  assert.equal((await request(path, body, headers)).code, 200);
  assert.equal(state.row.status, 'created');
  state.status = 'processed';
  assert.equal((await request(path, body, headers)).code, 200);
  assert.equal(state.row.status, 'paid');
  assert.equal(state.gets, 2);
  for (const [timestamp, expected] of [[Date.now(), 200], [Date.now() - 900000, 401]]) {
    const signature = createHmac('sha256', webhookKey)
      .update('id:' + mpid + ';request-id:' + requestId + ';ts:' + timestamp + ';').digest('hex');
    const result = await request('webhook?data.id=' + mpid, body, {
      'x-request-id': requestId, 'x-signature': 'ts=' + timestamp + ',v1=' + signature,
    });
    assert.equal(result.code, expected);
  }
  assert.equal((await request('descarga', { reference: standard.attempt, proof })).code, 403);
  assert.equal(state.signings, 0);
});

test('Orders puede enviar data.id en mayúsculas y firmarlo en minúsculas. Una cancelación no entrega el archivo', async () => {
  const { state, request } = system();
  await request('checkout', digital);
  state.status = 'canceled';
  state.patch = { total_paid_amount: undefined };
  const event = { type: 'order', action: 'order.canceled', live_mode: true,
    user_id: Number(seller), data: { id: mpid, status: 'canceled' } };
  const path = 'webhook?data.id=' + mpid + '&type=order';
  const ts = Math.floor(Date.now() / 1000);
  const requestId = randomUUID();
  const mac = createHmac('sha256', webhookKey)
    .update('id:' + mpid.toLowerCase() + ';request-id:' + requestId + ';ts:' + ts + ';').digest('hex');
  const headers = { 'x-request-id': requestId, 'x-signature': 'ts=' + ts + ',v1=' + mac };
  assert.equal((await request(path, event, { ...headers, 'x-request-id': randomUUID() })).code, 401);
  assert.equal((await request(path + '&data.id=' + mpid, event, headers)).code, 401);
  assert.equal(state.gets, 0);
  assert.equal((await request(path, event, headers)).code, 200);
  assert.equal(state.row.status, 'canceled');
  assert.equal((await request(path, event, headers)).code, 200);
  assert.equal(state.gets, 2);
  assert.equal((await request('descarga', { reference: digital.attempt, proof })).code, 403);
  assert.equal(state.signings, 0);
});

test('El comprobante de Alien vs. Predator conserva el plazo de la colección y distingue las descargas', async () => {
  const product = { id: '6db78cf4-9e0e-4bab-a6a1-267d40c714ff', title: 'Alien vs. Predator',
    model: null, images: ['/media/coleccion-alien-vs-predator.webp'] };
  const { request, state } = system({ product });
  const { quote } = resolveItem(product, 'painted');
  const input = { ...standard, attempt: randomUUID(), pieceId: product.id, variant: 'painted',
    color: null, quantity: 1, expectedTotal: quote.unitPrice };
  assert.equal((await request('checkout', input)).code, 200);
  state.status = 'processed';
  const reference = { reference: input.attempt };
  const order = (await request('estado', reference)).data;
  assert.equal(order.status, 'paid');
  assert.equal(order.preparation, 'duel');
  assert.equal(order.shelf, undefined);
  assert.deepEqual(deliveryWindow(order.preparation), quote.delivery);
  assert.match(quote.delivery.estimate, /20 a 30 días hábiles/);
  state.row.items = [
    { pieceId: '7ea5d161-60a5-4ef9-afd4-a28631f76dd1', variant: 'digital' },
    { pieceId: product.id, variant: 'painted' },
  ];
  assert.equal((await request('estado', reference)).data.preparation, 'duel');
  state.row.items.push({ pieceId: 'ab81fdba-ad3d-4070-9463-896ff6fcad92', variant: 'single' });
  assert.equal((await request('estado', reference)).data.preparation, 'warriors');
});
