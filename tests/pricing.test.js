import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage, homeWithLinks, quoteWithExamples } from '../server/pages.js';
import { bindPromotions } from '../src/catalog-data.js';
import { withPaths } from '../src/catalog-paths.js';
import { designFor, quoteFor, white } from '../src/finishes.js';
import { fileFor, purchaseUrl, resolveItem, totals } from '../src/purchase.js';
import { parseCOP, previewSale, priceChanges, priceOptions } from '../src/price-editor.js';
import { maxPrice, priceFor, promotionStatus, shopDay } from '../src/pricing.js';
import { orderFrom, paymentBody } from '../supabase/functions/mercado-pago/orders.js';
import { orderStore } from '../supabase/functions/mercado-pago/store.js';
import files from '../src/print-files.json' with { type: 'json' };

const html = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const sample = (key, section = 'personajes') => ({
  id: files[key]?.id || randomUUID(), title: key, model: 'giro/' + key,
  images: ['/media/' + key + '.webp'], section_id: section, sectionSlug: section,
});
const angel = sample('angel-del-ocaso');
const motor = sample('motor-nema-17', 'ingenieria');
const deal = (overrides = {}) => ({
  id: randomUUID(), enabled: true, starts_on: '2001-02-01', ends_on: '2099-12-31',
  percent_off: 20, variant: 'all', piece_id: null, section_id: null, ...overrides,
});
const rates = piece => priceOptions(piece).map(o => [o.key, o.unitPrice]);

test('El editor acepta COP enteros, evita importes ambiguos y solo guarda las tarifas cambiadas', () => {
  for (const amount of ['100000', '100.000', ' $ 100.000 COP ']) assert.equal(parseCOP(amount), 100000);
  for (const amount of ['0', '$', '-50', '10.5', '1e4', '10,000', '3.14.000', 'NaN', String(maxPrice + 1)])
    assert.ok(Number.isNaN(parseCOP(amount)), amount);
  assert.ok(totals(maxPrice, 99, 'national').total <= 2147483647);
  assert.equal(parseCOP('   '), null);
  const original = { single: '100.000', design: '190.000', digital: '70000' };
  assert.deepEqual(priceChanges(priceOptions(angel), original), {});
  assert.deepEqual(priceChanges(priceOptions(angel), { ...original, single: '99.900' }), { price_single: 99900 });
  assert.equal(priceChanges(priceOptions(angel), { ...original, single: '9.9' }), null);
  const custom = priceOptions({ ...angel, price_design: 150000, price_digital: 40000 });
  assert.deepEqual(priceChanges(custom, { ...original, design: '' }), { price_design: null, price_digital: null });
});

test('Las tarifas del panel respetan el modelo, las descargas y los acabados cotizables', () => {
  const p = { ...angel, price_single: 95000, price_design: 175000, price_digital: 67000 };
  assert.deepEqual(rates(p), [['single', 95000], ['design', 175000], ['digital', 67000]]);
  assert.equal(resolveItem(p, 'single', 'Negro'), null);
  assert.equal(purchaseUrl(p, { mix: true, slots: [0, 1] }), null);
  assert.equal(fileFor({ ...p, id: randomUUID() }), null);
  const painted = { ...sample('link-bosque', 'videojuegos'), price_design: 200000,
    promotions: [deal({ variant: 'design' })] };
  assert.equal(resolveItem(painted, 'painted', null).quote.unitPrice, 160000);
  assert.equal(resolveItem(painted, 'design', null), null);
  assert.equal(priceOptions(painted)[1].name, 'Pintada a mano');
  const tech = { ...motor, price_single: 32000, price_design: 300, price_digital: 11000 };
  assert.deepEqual(rates(tech), [['single', 32000], ['digital', 11000]]);
  assert.equal(resolveItem(tech, 'design', null), null);
  const other = { ...sample('nueva'), price_design: 20000, price_digital: 15000, promotions: [deal()] };
  assert.deepEqual(rates(other), [['single', null]]);
  assert.deepEqual(rates({ ...other, price_single: 26000 }), [['single', 20800]]);
});

test('Las promociones comienzan y terminan a medianoche en Colombia, con el último día incluido', () => {
  const d = deal({ starts_on: '2026-12-25', ends_on: '2026-12-25' });
  const p = { ...angel, promotions: [d] };
  for (const [stamp, status, price] of [
    ['2026-12-25T04:59:59.999Z', 'scheduled', 100000],
    ['2026-12-25T05:00:00.000Z', 'active', 80000],
    ['2026-12-26T04:59:59.999Z', 'active', 80000],
    ['2026-12-26T05:00:00.000Z', 'expired', 100000],
  ]) {
    const day = shopDay(Date.parse(stamp));
    assert.equal(promotionStatus(d, day), status);
    assert.equal(priceFor(p, 'single', 100000, day).unitPrice, price);
  }
  assert.equal(promotionStatus({ ...d, enabled: false }, '2026-12-25'), 'paused');
  assert.equal(promotionStatus({ ...d, ends_on: null }, '2032-12-25'), 'active');
});

test('El precio más bajo gana sin acumular promociones, incluso si cambia el precio normal', () => {
  const promos = [deal({ variant: 'physical' }), deal({ section_id: motor.section_id, percent_off: 50 }),
    deal({ variant: 'design', piece_id: angel.id, percent_off: null, sale_price: 149900 }),
    deal({ variant: 'digital', percent_off: 10 }), deal({ enabled: false, percent_off: 99 })];
  for (const promotions of [promos, [...promos].reverse()]) {
    const p = { ...angel, promotions };
    assert.deepEqual(rates(p), [['single', 80000], ['design', 149900], ['digital', 63000]]);
    assert.deepEqual(rates({ ...motor, promotions }), [['single', 9500], ['digital', 4000]]);
    assert.equal(resolveItem({ ...p, price_design: 120000 }, 'design', null).quote.unitPrice, 96000);
    assert.equal(quoteFor(p, { ...white(), design: designFor(p) }).regularPrice, 190000);
    assert.equal(quoteFor(p, { mix: true, slots: [0] }).unitPrice, null);
  }
  assert.equal(priceFor({ promotions: [deal({ percent_off: 15 })] }, 'single', 99990).unitPrice, 84992);
  assert.equal(priceFor({ promotions: [deal({ percent_off: 99 })] }, 'single', 1).unitPrice, 1);
});

test('La vista previa cuenta solo los artículos y las opciones aplicables el día de inicio', () => {
  const existing = deal({ piece_id: angel.id, variant: 'single', percent_off: 30 });
  const rows = [{ ...angel, promotions: [existing] }, motor].map(piece => ({ piece, options: priceOptions(piece) }));
  const draft = deal({ starts_on: '2030-05-01', variant: 'physical' });
  const preview = previewSale(rows, draft, '2026-01-01');
  assert.equal(preview.pieces, 2);
  assert.equal(preview.matched, 3);
  assert.equal(preview.better, 1);
  assert.deepEqual(preview.examples.map(o => o.unitPrice), [70000, 152000, 15200]);
  assert.equal(previewSale(rows, { ...draft, id: existing.id }).better, 0);
  assert.equal(previewSale(rows, { ...draft, section_id: motor.section_id, variant: 'design' }).matched, 0);
});

test('El cobro descarta precios enviados por el navegador y calcula el envío después del descuento', () => {
  const p = { ...motor, price_single: 24000, price_digital: 9000, promotions: [deal({ percent_off: 25 })] };
  const request = {
    pieceId: p.id, attempt: randomUUID(), name: 'Prueba local', email: 'prueba@example.test',
    phone: '3000000000', address: 'Dirección de prueba', department: 'Antioquia', city: 'Medellín',
    consent: true, quantity: 2, zone: 'national', variant: 'single', color: 'Azul', expectedTotal: 46000,
    unit_price: 1, price_single: 1, percent_off: 99, promotions: [deal({ percent_off: 99 })],
  };
  const order = orderFrom(request, p);
  assert.equal(order.unit_price, 18000);
  assert.equal(order.shipping, 10000);
  assert.equal(order.total, 46000);
  const body = paymentBody(order);
  assert.equal(body.total_amount, '46000');
  assert.deepEqual(body.items.map(i => [i.quantity, i.unit_price]), [[2, '18000'], [1, '10000']]);
  assert.throws(() => orderFrom(request, { ...p, promotions: [] }), /price/);
  assert.throws(() => orderFrom({ ...request, expectedTotal: 2 }, p), /price/);
  const digital = orderFrom({ ...request, variant: 'digital', zone: 'digital', quantity: 1, color: null,
    claimHash: 'a'.repeat(64), expectedTotal: 6750 }, p);
  assert.equal(digital.shipping, 0);
  assert.equal(digital.total, 6750);
  assert.equal(digital.file_path, fileFor(motor).path);
});

test('La consulta del servicio de cobro usa las tres tarifas y falla si no puede leer ofertas', async () => {
  const table = { ...motor, price_single: 40000, price_design: null, price_digital: 12000,
    catalog_sections: { name: 'Ingeniería' } };
  let error = null;
  const store = orderStore(null, { from(name) {
    if (name === 'catalog_promotions') return {
      select() { return this; }, order() { return this; }, data: [deal()], error,
    };
    assert.equal(name, 'catalog_pieces');
    return {
      select(cols) {
        for (const field of ['price_single','price_design','price_digital']) assert.ok(cols.split(',').includes(field));
        return this;
      },
      eq(field, id) { assert.equal(field, 'id'); assert.equal(id, motor.id); return this; },
      maybeSingle() { return { data: table }; },
    };
  } });
  assert.deepEqual(rates(await store.piece(motor.id)), [['single', 32000], ['digital', 9600]]);
  error = new Error('offline');
  await assert.rejects(store.piece(motor.id), /storage/);
});

test('Ficha, colección, WhatsApp, metadatos y precio descargable coinciden al abrir una oferta', () => {
  const item = sample('maceta-plantosaurio', 'hogar');
  const data = bindPromotions({ ...withPaths({ sections: [{ id: 'hogar', name: 'Hogar' }],
    pieces: [{ ...item, price_design: 75000 }] }), promotions: [deal()] });
  const [piece] = data.pieces;
  const template = homeWithLinks(html('index.html'), data);
  for (const page of [template, quoteWithExamples(html('cotizar/index.html'), data)]) {
    const block = load(page)('.print-sample');
    assert.equal(block.attr('data-sample'), item.id);
    assert.equal(block.find('strong').text(), 'Ver precio');
  }
  for (const current of [piece, undefined]) {
    const $ = load(catalogPage(template, data, data.sections[0], current));
    assert.equal($('#figure-price .price-amount').text(), '$60.000 COP');
    assert.equal($('#figure-price s').text(), '$75.000 COP');
    assert.equal($('#figure-price mark').text(), '−20 %');
    assert.equal($('.piece-tile small').text(), '$60.000 COP');
    assert.equal($('#figure-file b').text(), '$8.000 COP');
    assert.equal($('#figure-file s').text(), '$10.000 COP');
    assert.match(new URL($('#figure-order').attr('href')).searchParams.get('text'), /\$60\.000 COP/);
    assert.equal(bindPromotions(JSON.parse($('#catalog-data').text())).pieces[0].promotions.length, 1);
    if (current) {
      const offer = JSON.parse($('script[type="application/ld+json"]').text())['@graph'][0].offers;
      assert.equal(offer.price, 60000);
      assert.equal(offer.priceSpecification.price, 75000);
      assert.equal(offer.priceValidUntil, '2099-12-31');
      assert.equal($('meta[property="product:price:amount"]').attr('content'), '60000');
    }
  }
});
