import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { load } from 'cheerio';
import { withPaths, piecePath } from '../src/catalog-paths.js';
import { catalogSearch } from '../src/collections.js';
import { setFor, setSection, setPhoto, partPhoto } from '../src/sets.js';
import { catalogPage, sitemap } from '../server/pages.js';
import { preparationForOrder, deliveryWindow, designFor, white } from '../src/finishes.js';
import { priceOptions } from '../src/price-editor.js';
import { resolveItem, fileFor } from '../src/purchase.js';
import { resolveCart, selectionFor, encodeCart } from '../src/cart.js';
import { orderFrom, paymentBody } from '../supabase/functions/mercado-pago/orders.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20270101191653_colecciones_hogwarts_y_pequenos_guerreros.sql', import.meta.url), 'utf8');
const section = { name: 'Colecciones', id: setSection, page_heading: 'Colecciones' };
const catalog = withPaths({
  sections: [section],
  pieces: [
    { id: 'adc4dac4-f0ce-4ca4-8144-52bc2dfcc72f', title: 'Harry Potter · Hogwarts',
      images: ['', '-figuras', '-castillo', '-sombrero', '-casas', '-llaveros'].map(s => '/media/coleccion-hogwarts' + s + '.webp') },
    { id: 'ab81fdba-ad3d-4070-9463-896ff6fcad92', title: 'Pequeños guerreros',
      images: ['', '-comando', '-gorgonitas', '-exhibicion'].map(s => '/media/coleccion-pequenos-guerreros' + s + '.webp') },
  ].map(p => ({ ...p, model: null, section_id: setSection, description: p.title })),
});
const [school, army] = catalog.pieces;
const input = {
  name: 'Prueba de taller', email: 'prueba@example.test', consent: true, quantity: 1,
  zone: 'bogota', phone: '+57 300 000 0000', address: 'Calle de prueba 123',
};
const variants = [[336000, 1104000, 10, '10 a 20'], [915000, 3041000, 13, '30 a 45']];
const media = path => sharp(readFileSync(new URL('../public' + path, import.meta.url))).metadata();

test('Colecciones tiene portada propia, dos fichas y todas las piezas en el HTML inicial', () => {
  assert.equal(section.slug, 'colecciones');
  assert.ok(migration.includes(setSection));
  const home = load(catalogPage(html, catalog, section));
  assert.equal(home('#set-selection a').length, 2);
  assert.ok(home('#exhibit').is('[hidden]'));
  assert.ok(catalogSearch('Ravenclaw')(school, section));
  assert.ok(catalogSearch('Nick Nitro')(army, section));
  for (const [i, p] of catalog.pieces.entries()) {
    const url = piecePath(section, p);
    assert.ok(migration.includes(p.id) && migration.includes(p.title));
    assert.equal(home('#set-selection a').eq(i).attr('href'), url);
    assert.ok(sitemap(catalog).includes('https://capaco3d.com' + url));
    const $ = load(catalogPage(html, catalog, section, p));
    const product = JSON.parse($('script[type="application/ld+json"]').text())['@graph'][0];
    const [, price, count, days] = variants[i];
    assert.equal($('#set-inventory [data-part]').length, count);
    assert.equal(product.sku, p.id);
    assert.equal(product.offers.price, price);
    assert.ok(product.offers.shippingDetails.deliveryTime.description.includes(days));
    for (const id of ['#figure-file', '#mix-colors', '#swatches']) assert.ok($(id).is('[hidden]'));
    assert.equal($('#feature-title').text(), p.title);
  }
});

test('Las vistas de las 23 piezas y de cada conjunto existen en sus dos acabados', async () => {
  for (const p of catalog.pieces) {
    const set = setFor(p);
    assert.equal(set.views.length, p.images.length);
    for (const path of p.images) {
      assert.ok(migration.includes(path));
      for (const blank of [true, false]) {
        const img = await media(setPhoto(p, path, blank));
        assert.ok(img.width >= 1100 && img.hasAlpha);
      }
    }
    for (const [i] of set.pieces.entries()) {
      const photos = ['', '-blanco', '-mini', '-blanco-mini', '-perfil', '-atras'];
      if (set.portraits) photos.push('-detalle');
      for (const view of photos) {
        const img = await media(partPhoto(p, i, view));
        assert.ok(img.hasAlpha && img.width > 150 && img.height > 75);
      }
    }
  }
});

test('Una compra física completa por acabado en el carrito y en el pago directo', () => {
  for (const [i, piece] of catalog.pieces.entries()) {
    const [blank, painted, ,days] = variants[i];
    assert.equal(fileFor(piece), null);
    assert.deepEqual(priceOptions(piece).map(q => q.unitPrice), [blank, painted]);
    for (const [variant, color] of [['single', 'Rojo'], ['single', 'Negro'], ['design'], ['digital'], ['mix']])
      assert.equal(resolveItem(piece, variant, color), null);
    for (const [variant, color, expectedTotal] of [['single','Blanco',blank], ['painted',null,painted]]) {
      const { finish, quote } = resolveItem(piece, variant, color);
      assert.equal(quote.unitPrice, expectedTotal);
      assert.ok(quote.note.includes(days));
      const selection = selectionFor(piece, finish);
      const basket = resolveCart([selection], [piece]);
      assert.equal(basket.quantity, 1);
      assert.equal(basket.lines.length, 1);
      assert.equal(basket.digital, 0);
      assert.equal(basket.subtotal, expectedTotal);
      const data = { ...input, attempt: randomUUID(), variant, pieceId: piece.id, color, expectedTotal };
      const direct = orderFrom(data, piece);
      const cart = orderFrom({ ...data, variant: 'cart', color: null, prices: [expectedTotal],
        cart: encodeCart([selection]) }, [piece]);
      for (const order of [direct, cart]) {
        const billing = paymentBody(order);
        assert.equal(billing.items.length, 1);
        assert.equal(billing.items[0].quantity, 1);
        assert.equal(Number(billing.items[0].unit_price), expectedTotal);
        assert.equal(order.kind, 'physical');
        assert.equal(order.file_path, null);
        assert.equal(order.total, expectedTotal);
      }
      assert.throws(() => orderFrom({ ...data, expectedTotal: expectedTotal - 1 }, piece));
    }
  }
});

test('La confirmación usa los identificadores guardados y el plazo más largo en cualquier orden', () => {
  const a = selectionFor(school, white());
  const b = selectionFor(army, { ...white(), design: designFor(army) });
  const shelf = { pieceId: '1eb0260e-933e-43f5-b40c-8fbc50d07427' };
  for (const lines of [[a, b], [b, a], [shelf, a, b], [b, shelf]]) {
    const estimate = deliveryWindow(preparationForOrder(lines));
    assert.match(estimate.estimate, /30 a 45/);
    assert.deepEqual(estimate.preparation, [28, 40]);
  }
  assert.match(deliveryWindow(preparationForOrder([a])).estimate, /10 a 20/);
  assert.match(deliveryWindow(preparationForOrder([shelf, a])).estimate, /20 a 30/);
  assert.equal(resolveCart([a, b], catalog.pieces).subtotal, 3377000);
});
