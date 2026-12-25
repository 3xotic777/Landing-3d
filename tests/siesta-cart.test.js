import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { publishableKey } from '../src/catalog-data.js';
import { siestaCount, siestaId } from '../src/siesta.js';
import { decodeBasket, encodeBasket, lineAmount, lineLabel, resolveBasket } from '../src/siesta-cart.js';
import { orderStore } from '../supabase/functions/mercado-pago/store.js';
import { createHandler } from '../supabase/functions/mercado-pago/handler.js';
import { mpEndpoint, orderFrom, paymentBody, samePurchase, shop } from '../supabase/functions/mercado-pago/orders.js';

const products = Array.from({ length: siestaCount }, (_, i) => ({
  id: siestaId(i + 1), title: ({ 0: 'Panda', 1: 'Pingüino', 20: 'Pato' })[i] || 'Llavero ' + (i + 1),
  sectionSlug: 'llaveritos', section_id: '304fa027-47ef-4792-9a9b-000000000013',
  images: ['/media/siesta-' + String(i + 1).padStart(2, '0') + '.webp'], model: null,
}));
const lines = [
  { number: 1, fixed: false, white: false, quantity: 2 },
  { number: 2, fixed: true, white: true, quantity: 1 },
  { number: 1, fixed: true, white: false, quantity: 1 },
];
const input = {
  attempt: randomUUID(), pieceId: products[0].id, variant: 'siesta', color: null, lines,
  quantity: 4, consent: true, zone: 'bogota', expectedTotal: 20000,
  name: 'Prueba de pedido', address: 'Calle de prueba 123', phone: '3000000000', email: 'prueba@example.test',
};
const outside = { ...input, zone: 'national', city: 'Cali', department: 'Valle del Cauca', expectedTotal: 30000 };

test('La selección conserva las cuatro variantes de cada animal y respeta el límite de líneas de la tienda', () => {
  const variants = products.flatMap((_, i) => Array.from({ length: 4 }, (_, j) => ({
    number: i + 1, fixed: j > 1, white: j % 2 === 1, quantity: 1,
  })));
  for (const line of variants) assert.deepEqual(decodeBasket(encodeBasket([line])), [line]);
  assert.equal(resolveBasket(variants.slice(0, 81), products), null);
  const all = [...variants.slice(0, 4), ...variants.slice(-76)];
  all[0].quantity = 20;
  const basket = resolveBasket(all, products);
  assert.equal(basket.quantity, 99);
  assert.equal(basket.subtotal, 495000);
  assert.equal(basket.lines.length, 80);
  assert.equal(lineAmount(basket.lines[0]), 100000);
  assert.equal(lineLabel(basket.lines[0]), 'Articulado · A color');
  assert.equal(lineLabel(basket.lines[3]), 'Fijo · Blanco');
  const encoded = encodeBasket(basket.lines);
  assert.match(encoded, /^[a-z0-9.]+$/);
  assert.deepEqual(decodeBasket(new URLSearchParams({ llaveritos: encoded }).get('llaveritos')), all);
  assert.deepEqual(resolveBasket(basket.lines, products), basket);
  const order = orderFrom({ ...input, lines: all, quantity: 99, expectedTotal: 495000 }, products);
  assert.equal(order.items.length, 80);
  assert.ok(Buffer.byteLength(JSON.stringify({ ...input, lines: all })) < 8192);
  assert.equal(paymentBody(order).items.length, 1);
});

test('El pato se puede cobrar solo y con las demás figuras, con envío por pedido', () => {
  const duck = products[20];
  const options = decodeBasket('21ac1.21ab1.21fc1.21fb1');
  const base = { ...input, lines: options, pieceId: duck.id };
  assert.equal(orderFrom(base, products).total, 20000);
  const single = orderFrom({ ...base, lines: options.slice(0, 1), expectedTotal: 5000, quantity: 1 }, products);
  assert.match(single.finish, /Pato · Articulado · A color/);
  const mixed = decodeBasket('12ac2.09ac2.11ac1.01ac2.02ac1.08ac1.15ac1.13ac1.16ac1.17ac1.20ac1.21ac1.03ac1');
  const order = orderFrom({ ...outside, lines: mixed, pieceId: siestaId(12), quantity: 16, expectedTotal: 90000 }, products);
  assert.equal(order.shipping, 10000);
  assert.equal(order.items.find(x => x.pieceId === duck.id).unitPrice, 5000);
  assert.equal(order.total, 90000);
  assert.throws(() => orderFrom({ ...base, expectedTotal: 5000 }, products), /price/);
});

test('No se aceptan enlaces truncados, líneas duplicadas, modelos ajenos o cantidades fuera de rango', () => {
  for (const raw of ['', null, 1, '01ac01', '01fc2.', '00ac1', (siestaCount + 1) + 'ac1', '01ab0', '01ac1.01ac1',
    '01ac100', '01ac99.02fc1', '01AC1', '01ac1\n', '01aa1', '01ac1.']) assert.equal(decodeBasket(raw), null);
  for (const patch of [{ number: 1.1 }, { number: 0 }, { number: siestaCount + 1 }, { number: '1' },
    { fixed: 0 }, { white: null }, { quantity: 98 }, { quantity: 1.1 }, { quantity: -1 }, { quantity: '1' }]) {
    const bad = [{ ...lines[0], ...patch }, ...lines.slice(1)];
    assert.equal(resolveBasket(bad, products), null);
    assert.equal(encodeBasket(bad), null);
  }
  for (const bad of [[], null, {}, [null], [lines[0], lines[0]]])
    assert.throws(() => orderFrom({ ...input, lines: bad }, products), /invalid/);
  assert.throws(() => orderFrom(input, products.slice(1)), /quote/);
  assert.equal(resolveBasket(lines, [products[0], { ...products[1], id: randomUUID() }]), null);
});

test('Los importes y datos de producción se reconstruyen desde la tienda en cada pedido', () => {
  const order = orderFrom({ ...input, title: 'Ajeno', unit_price: 1, shipping: 10, items: [] }, products);
  assert.equal(order.title, 'Llaveros Modo Siesta');
  assert.equal(order.kind, 'physical');
  assert.equal(order.file_path, null);
  assert.equal(order.claim_hash, null);
  assert.equal(order.total, 20000);
  assert.equal(order.shipping, 0);
  assert.equal(order.unit_price, 5000);
  assert.equal(order.quantity, 4);
  assert.deepEqual(order.items, lines.map(line => ({
    ...line, pieceId: products[line.number - 1].id, title: products[line.number - 1].title, unitPrice: 5000,
  })));
  const national = orderFrom(outside, products);
  assert.equal(national.shipping, 10000);
  assert.equal(national.total, 30000);
  const payload = paymentBody(national);
  assert.equal(payload.total_amount, '30000');
  assert.deepEqual(payload.items.map(i => [i.quantity, i.unit_price]), [[4, '5000'], [1, '10000']]);
  const one = orderFrom({ ...input, quantity: 2, lines: lines.slice(0, 1), expectedTotal: 10000 }, products);
  assert.match(one.finish, /Panda · Articulado · A color/);
  for (const changes of [{ expectedTotal: 1 }, { quantity: 3 }, { zone: 'digital' }, { pieceId: products[1].id },
    { claimHash: 'a'.repeat(64) }, { color: 'Blanco' }, { variant: 'single' }, { variant: 'digital' },
    { lines: lines.map(line => ({ ...line, unitPrice: 1 })) }])
    assert.throws(() => orderFrom({ ...input, ...changes }, products));
  const { lines: excluded, ...single } = input;
  for (const [variant, color] of [['single', 'Blanco'], ['design', null]])
    assert.throws(() => orderFrom({ ...single, variant, color }, products[0]), /quote/);
});

test('Los descuentos diferentes se cobran como un solo conjunto y conservan el desglose exacto', () => {
  const promotion = {
    enabled: true, starts_on: '2000-01-01', variant: 'single', piece_id: products[1].id, sale_price: 4001,
  };
  const offers = products.map(piece => ({ ...piece, promotions: [promotion] }));
  const itemized = resolveBasket(lines, offers);
  assert.equal(itemized.subtotal, 19001);
  assert.throws(() => orderFrom(outside, offers), /price/);
  const order = orderFrom({ ...outside, expectedTotal: 29001 }, offers);
  assert.deepEqual(order.items.map(i => i.unitPrice), [5000, 4001, 5000]);
  assert.equal(order.unit_price, 19001);
  assert.equal(order.quantity, 1);
  assert.equal(order.total, order.unit_price * order.quantity + order.shipping);
  assert.deepEqual(paymentBody(order).items.map(i => [i.quantity, i.unit_price]), [[1, '19001'], [1, '10000']]);
});

test('El cobro consulta de una vez los modelos, persiste las variantes y distingue reintentos de cambios', async () => {
  const counters = { products: 0, promos: 0, orders: 0 };
  const catalog = { from(table) {
    if (table === 'catalog_promotions') {
      counters.promos++;
      return { select() { return this; }, order() { return this; }, data: [] };
    }
    assert.equal(table, 'catalog_pieces');
    counters.products++;
    return {
      select() { return this; },
      in(field, ids) {
        assert.equal(field, 'id');
        assert.deepEqual(ids, products.slice(0, 2).map(p => p.id));
        return { data: products.slice(0, 2).reverse().map(piece => ({
          ...piece, catalog_sections: { name: 'Llaveritos' },
        })) };
      },
    };
  } };
  const seller = '1234', id = 'ORD0123456789ABC';
  const checkout = 'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=' + id;
  let saved;
  const store = {
    ...orderStore(null, catalog),
    byId: async () => saved,
    save: async order => {
      // PostgreSQL may reorder keys in a JSONB object.
      const items = order.items.map(line => Object.fromEntries(Object.entries(line).reverse()));
      saved = { ...order, items };
      assert.ok(samePurchase(saved, order));
      return saved;
    },
  };
  const handle = createHandler({
    store, token: 'example', secret: 'example', seller,
    fetcher: async (url, opts) => {
      if (url === mpEndpoint + '/users/me') return Response.json({ id: seller, site_id: 'MCO' });
      assert.equal(url, mpEndpoint + '/v1/orders');
      assert.equal(opts.headers['X-Idempotency-Key'], input.attempt);
      counters.orders++;
      return Response.json({
        ...JSON.parse(opts.body), id, user_id: seller, status: 'created', checkout_url: checkout,
        last_updated_date: '2026-12-24T00:00:00Z', country_code: 'COL', currency: 'COP',
      });
    },
  });
  const submit = data => handle(new Request('https://example.test/checkout', {
    method: 'POST', headers: { origin: shop, apikey: publishableKey, 'content-type': 'application/json' },
    body: JSON.stringify(data),
  }));
  assert.equal((await submit({ ...input, quantity: 1 })).status, 422);
  assert.deepEqual(counters, { products: 0, promos: 0, orders: 0 });
  assert.deepEqual(await (await submit(input)).json(), { reference: input.attempt, checkout });
  assert.deepEqual(counters, { products: 1, promos: 1, orders: 1 });
  assert.equal((await submit(input)).status, 200);
  const changed = lines.map((line, i) => i === 1 ? { ...line, fixed: false } : line);
  assert.equal((await submit({ ...input, lines: changed })).status, 409);
  assert.equal(counters.orders, 1);
});
