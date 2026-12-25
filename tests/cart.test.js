import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { publishableKey } from '../src/catalog-data.js';
import { designFor, initialFinish } from '../src/finishes.js';
import { fileFor, fingerprint } from '../src/purchase.js';
import { siestaId } from '../src/siesta.js';
import {
  addSelection, cartKey, cartLabel, cartUrl, decodeCart, encodeCart, legacyKey, productId,
  resolveCart, selectionFor,
} from '../src/cart.js';
import { readCart, rememberBasket, saveCart, syncBasket } from '../src/cart-storage.js';
import { createHandler } from '../supabase/functions/mercado-pago/handler.js';
import {
  mpEndpoint, orderFrom, paymentBody, samePurchase, shop,
} from '../supabase/functions/mercado-pago/orders.js';

const panda = { id: siestaId(1), title: 'Panda', images: ['/media/siesta-01.webp'], sectionSlug: 'llaveritos' };
const cat = { id: 'e85ceec3-d6a3-467e-9a1d-310780183f30', title: 'Gato mago', images: [],
  model: 'giro/gato-mago', price_single: 18000, price_design: 28000, price_digital: 7000 };
const motor = { id: '52db51bd-8ee4-5a80-b7e9-3d1ce3133cab', title: 'Motor NEMA 17', sectionSlug: 'ingenieria',
  model: 'giro/motor-nema-17', images: [], price_single: 19000, price_digital: 8000 };
const painted = { id: '9123b9fa-7ac0-47ad-abd2-493a0f942800', title: 'Bosque', model: 'giro/link-bosque', images: [] };
const blank = { id: 'a68a45db-8d76-47e8-a5f5-d06fc2585981', model: 'giro/angel-del-ocaso', title: 'Ángel', images: [] };
const products = [motor, painted, cat, blank, panda];
const animal = { number: 1, fixed: true, white: false, quantity: 2 };
const print = piece => selectionFor(piece, initialFinish(designFor(piece), piece));
const zip = piece => ({ pieceId: piece.id, variant: 'digital', quantity: 1 });
const blue = { pieceId: cat.id, variant: 'single', slots: [3], quantity: 1 };
const mix = { ...blue, variant: 'mix', slots: [3, 2, 5] };
const mixed = [print(cat), animal, zip(motor), blue, zip(cat)];
const proof = 'e'.repeat(64);
const claimHash = await fingerprint(proof);
const contact = { email: 'test@example.test', name: 'Carrito de prueba' };
const national = { phone: '3000000000', address: 'Calle de prueba 123', department: 'Antioquia', city: 'Medellín' };
function request(lines = mixed, zone = 'national', pieces = products) {
  const cart = resolveCart(lines, pieces);
  return {
    ...contact, ...(zone === 'digital' ? {} : { ...national, city: zone === 'bogota' ? '' : national.city,
      department: zone === 'bogota' ? '' : national.department }),
    attempt: randomUUID(), consent: true, pieceId: productId(lines[0]), variant: 'cart', color: null,
    cart: encodeCart(lines), quantity: cart.quantity, zone, prices: cart.lines.map(line => line.unitPrice),
    expectedTotal: cart.subtotal + (zone === 'national' ? 10000 : 0), ...(cart.digital ? { claimHash } : {}),
  };
}

test('El carrito distingue colores, diseños, archivos y las versiones de cada llavero', () => {
  const lines = [...mixed, { ...animal, fixed: false }, { ...blue, slots: [0] }, print(painted), print(motor), mix];
  assert.deepEqual(decodeCart(encodeCart(lines)), lines);
  assert.equal(cartUrl([animal]), '/pago/?llaveritos=01fc2');
  const cart = resolveCart(lines, products);
  assert.equal(cart.lines.at(-3).variant, 'painted');
  assert.equal(cart.lines.at(-2).variant, 'single');
  assert.equal(cart.lines.at(-1).unitPrice, null);
  assert.equal(cart.quoted, 1);
  assert.equal(cart.digital, 2);
  assert.equal(cartLabel(cart.lines[1]), 'Fijo · A color');
  assert.equal(cart.lines[3].colors, 'Azul');
  assert.equal(cart.lines.at(-1).colors, 'Azul · Turquesa · Coral');
  assert.equal(cartUrl(cart.payable), '/pago/?carrito=' + encodeCart(lines.slice(0, -1)));
  assert.equal(cartUrl([]), null);
  const next = addSelection(lines, { ...blue, quantity: 2 }).lines;
  assert.equal(next.length, lines.length);
  assert.equal(next[3].quantity, 3);
  assert.equal(lines[3].quantity, 1);
  assert.match(addSelection(lines, zip(cat)).error, /una copia/);
  assert.equal(resolveCart([print(blank)], products).lines[0].variant, 'design');
  assert.equal(resolveCart([{ ...blue, pieceId: blank.id }], products), null);
  assert.equal(resolveCart([{ ...print(cat), pieceId: motor.id }], products), null);
  assert.equal(resolveCart([zip(panda)], products), null);
  assert.equal(resolveCart([zip({ id: randomUUID() })], products), null);
});

test('Solo viajan selecciones válidas en los enlaces y se respetan los límites del pedido', () => {
  const code = encodeCart([blue]);
  for (const raw of [null, {}, '', '01fc0', '01fc1.01fc3', code + '.', code + '0.'.repeat(80),
    code + '.' + code, code.toUpperCase(), code.replace('-s3', '-s8'), code.replace('-s3', '-s33'),
    code.replace('-s3', '-s'), code.replace('-s3', '-m11'), code.replace('-s3', '-m01234'),
    code.replace('-s3', '-d3'), code.replace('-s3', '-x'), code + '00', encodeCart([zip(cat)]) + '1'])
    assert.equal(decodeCart(raw), null);
  assert.equal(encodeCart([{ ...blue, quantity: -1 }]), null);
  assert.equal(encodeCart([{ ...blue, quantity: 1.4 }]), null);
  assert.equal(encodeCart([{ ...animal, fixed: 1 }]), null);
  assert.equal(encodeCart([null]), null);
  assert.equal(encodeCart([{ ...zip(cat), quantity: 2 }]), null);
  assert.equal(encodeCart([{ ...blue, pieceId: panda.id }]), null);
  assert.equal(encodeCart([{ ...blue, quantity: 99 }, animal]), null);
  const many = Array.from({ length: 80 }, () => ({ ...blue, pieceId: randomUUID() }));
  many[0].quantity = 20;
  assert.deepEqual(decodeCart(encodeCart(many)), many);
  assert.equal(encodeCart([...many, blue]), null);
  assert.match(addSelection(many, many[0]).error, /99/);
});

test('Un pago reúne las piezas físicas y los ZIP, con impuestos y un solo envío', () => {
  const nationalOrder = orderFrom(request(), products);
  assert.equal(nationalOrder.total, 81000);
  assert.equal(nationalOrder.shipping, 10000);
  assert.equal(nationalOrder.kind, 'physical');
  assert.equal(nationalOrder.finish, '4 piezas impresas · 2 archivos 3D');
  assert.deepEqual(nationalOrder.download_paths, [fileFor(motor).path, fileFor(cat).path]);
  assert.equal(nationalOrder.claim_hash, claimHash);
  assert.doesNotMatch(JSON.stringify(nationalOrder.items), /claim_hash|[.]zip|download_paths/);
  assert.ok(!samePurchase(nationalOrder, { ...nationalOrder, download_paths: nationalOrder.download_paths.slice().reverse() }));
  const mp = paymentBody(nationalOrder);
  assert.equal(mp.items.length, 6);
  assert.match(mp.items[0].title, /Gato mago · Con diseño/);
  assert.match(mp.items[1].title, /Panda · Fijo · A color/);
  assert.match(mp.items[2].title, /Solo archivo 3D/);
  assert.equal(mp.items.at(-1).title, 'Envío nacional');
  assert.equal(mp.items.reduce((sum, x) => sum + Number(x.unit_price) * x.quantity, 0), Number(mp.total_amount));
  assert.doesNotMatch(JSON.stringify(mp), /[.]zip|claim_hash|Calle de prueba/);
  const local = orderFrom(request(mixed, 'bogota'), products);
  assert.equal(local.total, 71000);
  assert.equal(local.shipping, 0);
  assert.equal(paymentBody(local).items.length, 5);
  const physical = orderFrom(request([print(motor), animal, print(cat)]), products);
  assert.equal(physical.total, 67000);
  assert.equal(physical.claim_hash, null);
  assert.equal(physical.download_paths, null);
});

test('Un pedido enteramente digital exige acceso privado y solo datos de contacto', () => {
  const data = request([zip(cat), zip(motor)], 'digital');
  const order = orderFrom(data, products);
  assert.equal(order.kind, 'digital');
  assert.equal(order.total, 15000);
  assert.equal(order.shipping, 0);
  assert.deepEqual(order.customer, contact);
  assert.equal(order.finish, '2 archivos 3D');
  assert.deepEqual(order.download_paths, [fileFor(cat).path, fileFor(motor).path]);
  assert.throws(() => orderFrom({ ...data, claimHash: null }, products), /invalid/);
  assert.throws(() => orderFrom({ ...data, zone: 'national', ...national }, products), /invalid/);
  assert.throws(() => orderFrom({ ...request(), zone: 'digital' }, products), /invalid/);
  assert.throws(() => orderFrom({ ...request([animal]), claimHash }, products), /invalid/);
});

test('El servidor cotiza con promociones vigentes y rechaza una línea alterada aunque el total coincida', () => {
  const sale = { enabled: true, variant: 'physical', starts_on: '2026-01-01', percent_off: 25 };
  const stock = products.map(p => p === cat ? { ...p, promotions: [sale] } : p);
  const discounted = resolveCart(mixed, stock);
  assert.equal(discounted.regular, 71000);
  assert.equal(discounted.subtotal, 59500);
  assert.equal(orderFrom(request(mixed, 'national', stock), stock).total, 69500);
  const data = request();
  assert.throws(() => orderFrom(data, stock), /price/);
  assert.throws(() => orderFrom(data, [cat, motor]), /quote/);
  assert.throws(() => orderFrom({ ...data, prices: [27000, 5000, 8000, 19000, 7000] }, products), /price/);
  assert.throws(() => orderFrom({ ...data, expectedTotal: 71000 }, products), /price/);
  for (const patch of [{ quantity: 2 }, { address: '' }, { claimHash: null }, { lines: [animal] },
    { color: 'Otro' }, { pieceId: motor.id }, { consent: false }, { prices: [0] }, { cart: encodeCart([mix]) }])
    assert.throws(() => orderFrom({ ...data, ...patch }, products), /invalid/);
});

test('El carrito antiguo migra sin perder llaveritos, pendientes, cotizaciones ni compras posteriores', () => {
  const values = new Map([[legacyKey, '01fc2']]);
  const store = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  assert.deepEqual(readCart(store), [animal]);
  assert.equal(values.has(legacyKey), false);
  assert.equal(values.get(cartKey), '01fc2');
  const order = { reference: randomUUID(), status: 'paid' };
  values.set(legacyKey + ':' + order.reference, '01fc2');
  syncBasket(order, store);
  assert.deepEqual(readCart(store), []);
  saveCart([...mixed, mix], store);
  rememberBasket(order.reference, mixed, store);
  syncBasket({ ...order, status: 'pending' }, store);
  assert.deepEqual(readCart(store), [...mixed, mix]);
  syncBasket(order, store);
  assert.deepEqual(readCart(store), [mix]);
  saveCart(mixed, store);
  syncBasket(order, store);
  assert.deepEqual(readCart(store), mixed);
  rememberBasket(order.reference, mixed, store);
  saveCart([...mixed, mix], store);
  syncBasket(order, store);
  assert.deepEqual(readCart(store), [...mixed, mix]);
  for (const status of ['failed', 'canceled', 'refunded']) {
    rememberBasket(order.reference, mixed, store);
    syncBasket({ ...order, status }, store);
    assert.deepEqual(readCart(store), [...mixed, mix]);
  }
  assert.equal(saveCart([animal], { setItem() { throw new Error('blocked'); } }), false);
});

test('El servidor revisa cada ZIP y cada pago, entrega por índice y evita duplicar intentos', async () => {
  const seller = '1234', id = 'ORD0123456789ABC';
  const checkout = 'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=' + id;
  let saved, remote, missing = fileFor(cat).path, charges = 0;
  const signed = [];
  const store = {
    pieces: async ids => {
      assert.deepEqual(ids, [cat.id, panda.id, motor.id]);
      return products;
    },
    byId: async ref => ref === saved?.id ? saved : null,
    save: async order => (saved = order),
    fileExists: async path => path !== missing,
    sign: async path => { signed.push(path); return 'https://private.example.test/' + path; },
    update: async (order, status, mp_updated_at) => (saved = { ...order, status, mp_updated_at }),
  };
  const data = request();
  const handle = createHandler({
    store, token: 'example', secret: 'example', seller,
    fetcher: async (url, opts) => {
      if (url === mpEndpoint + '/users/me') return Response.json({ id: seller, site_id: 'MCO' });
      if (url === mpEndpoint + '/v1/orders/' + id) return Response.json(remote);
      assert.equal(url, mpEndpoint + '/v1/orders');
      assert.equal(opts.headers['X-Idempotency-Key'], data.attempt);
      charges++;
      remote = { ...JSON.parse(opts.body), id, user_id: seller, status: 'created', checkout_url: checkout,
        last_updated_date: '2026-12-24T00:00:00Z', country_code: 'COL', currency: 'COP' };
      return Response.json(remote);
    },
  });
  async function call(route, input, status) {
    const res = await handle(new Request('https://example.test/' + route, {
      method: 'POST', headers: { origin: shop, apikey: publishableKey, 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }));
    const json = await res.json();
    assert.equal(res.status, status);
    return json;
  }
  const reference = data.attempt;
  assert.equal((await call('checkout', data, 503)).error, 'file');
  assert.equal(charges, 0);
  missing = null;
  for (let i = 0; i < 2; i++) assert.deepEqual(await call('checkout', data, 200), { reference, checkout });
  const edited = mixed.map(row => row === animal ? { ...row, fixed: false } : row);
  await call('checkout', { ...data, cart: encodeCart(edited) }, 409);
  assert.equal(charges, 1);
  assert.equal((await call('estado', { reference, proof }, 200)).files, undefined);
  assert.equal((await call('descarga', { reference, proof }, 403)).error, 'unpaid');
  Object.assign(remote, { status: 'processed', status_detail: 'accredited',
    total_paid_amount: remote.total_amount, last_updated_date: '2026-12-24T01:00:00Z' });
  for (const p of ['', '0'.repeat(64), undefined]) {
    const result = await call('estado', { reference, proof: p }, 200);
    assert.equal(result.status, 'paid');
    assert.equal(result.hasDownloads, true);
    assert.equal(result.files, undefined);
    assert.doesNotMatch(JSON.stringify(result), /claim_hash|download_paths|customer|[.]zip|NEMA/);
    await call('descarga', { reference, proof: p }, 403);
  }
  for (const index of [-1, 2, null, '1', 0.5])
    await call('descarga', { reference, proof, index }, 403);
  assert.equal(signed.length, 0);
  const authorized = await call('estado', { reference, proof }, 200);
  assert.deepEqual(authorized.files, [motor.title, cat.title]);
  for (const index of [1, 0]) await call('descarga', { reference, proof, index }, 200);
  assert.deepEqual(signed, [fileFor(cat).path, fileFor(motor).path]);
  for (const status of ['refunded', 'canceled']) {
    Object.assign(remote, { status, last_updated_date: '2026-12-24T02:00:00Z' });
    assert.equal((await call('descarga', { reference, proof, index: 0 }, 403)).error, 'unpaid');
  }
  assert.equal(signed.length, 2);
});
