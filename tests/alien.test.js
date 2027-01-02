import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { load } from 'cheerio';
import sharp from 'sharp';
import { withPaths, piecePath } from '../src/catalog-paths.js';
import { catalogSearch } from '../src/collections.js';
import { catalogPage, sitemap } from '../server/pages.js';
import { designFor, pieceKey, preparationForOrder } from '../src/finishes.js';
import { partPhoto, setPhoto, setFor } from '../src/sets.js';
import { relatedFigures } from '../src/set-catalog.js';
import { coverImage } from '../src/catalog-media.js';
import { fileFor, resolveItem } from '../src/purchase.js';
import { encodeCart, resolveCart, selectionFor } from '../src/cart.js';
import { orderFrom, paymentBody } from '../supabase/functions/mercado-pago/orders.js';
import captions from '../src/image-captions.json' with { type: 'json' };
import prices from '../src/piece-prices.json' with { type: 'json' };

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const sql = [
  read('supabase/migrations/20270102044038_coleccion_alien_vs_predator_y_personajes.sql'),
  read('supabase/migrations/20270102044039_figura_2b_nier_automata.sql'),
].join('\n');
const pieces = [...sql.matchAll(/\('([0-9a-f-]{36})',\s*'([0-9a-f-]{36})',\s*'([^']+)',\s*'([^']+)',\s*array\[([^\]]+)\],\s*(?:null|'([^']+)')/g)]
  .map(([, id, section_id, title, description, paths, model]) => ({
    id, section_id, title, description, model: model || null,
    images: [...paths.matchAll(/'([^']+)'/g)].map(m => m[1]),
  }));
const catalog = withPaths({
  sections: [
    { name: 'Colecciones', id: '6aaecf37-e29d-4f84-a1ad-593b5e96cbca' },
    { name: 'Personajes', id: '304fa027-47ef-4792-9a9b-000000000007' },
    { name: 'Videojuegos', id: '304fa027-47ef-4792-9a9b-000000000010' },
  ],
  pieces,
});
const [set, alien, predator, nier] = pieces;
const routes = ['/colecciones/alien-vs-predator/', '/personajes/xenomorfo/', '/personajes/predator/', '/videojuegos/2b-nier-automata/'];
const downloadable = p => p === alien || p === predator;
const input = {
  name: 'Prueba de catálogo', email: 'prueba@example.test', consent: true, quantity: 1,
  zone: 'bogota', phone: '+57 300 000 0000', address: 'Calle de prueba 123',
};

test('Las cuatro altas tienen direcciones canónicas, fotos, plazos y ofertas coherentes', () => {
  assert.equal(pieces.length, 4);
  const xml = sitemap(catalog);
  for (const [i, p] of pieces.entries()) {
    const section = catalog.sections.find(s => s.id === p.section_id);
    const url = 'https://capaco3d.com' + routes[i];
    assert.equal(piecePath(section, p), routes[i]);
    assert.ok(xml.includes('<loc>' + url + '</loc><lastmod>2027-01-02</lastmod>'));
    assert.ok(xml.includes('<image:loc>https://capaco3d.com' + coverImage(p) + '</image:loc>'));
    const $ = load(catalogPage(html, catalog, section, p));
    assert.equal($('link[rel="canonical"]').attr('href'), url);
    const product = JSON.parse($('script[type="application/ld+json"]').text())['@graph'][0];
    assert.equal(product.sku, p.id);
    assert.equal(product.offers.price, prices[pieceKey(p)].painted);
    const range = ['20 a 30', '10 a 20', '10 a 20', '5 a 15'][i];
    assert.ok(product.offers.shippingDetails.deliveryTime.description.includes(range));
    assert.equal($('#figure-file').is('[hidden]'), !downloadable(p));
    if (downloadable(p)) assert.equal($('#figure-file').attr('href'), fileFor(p).url);
    assert.equal($('#set-inventory [data-part]').length, p === set ? 4 : 0);
    assert.ok(catalogSearch(['Facehugger','Xenomorph','Yautja','YoRHa'][i])(p, section));
    for (const img of p.images) assert.ok(captions[img], img);
  }
  const links = list => relatedFigures(set, list, catalog.sections);
  assert.ok(links(pieces).includes(routes[1]) && links(pieces).includes(routes[2]));
  assert.ok(!links([alien]).includes(routes[2]));
  assert.ok(relatedFigures(predator, pieces, catalog.sections).includes(routes[0]));
  assert.equal(relatedFigures(nier, pieces, catalog.sections), '');
});

test('Los giros, retratos y las cuatro piezas de la colección tienen recursos locales', async () => {
  const paths = new Set();
  assert.equal(setFor(set).pieces.length, 4);
  for (const p of pieces) {
    for (const img of [coverImage(p), ...p.images]) paths.add(img);
    if (p === set) {
      for (const img of p.images) paths.add(setPhoto(set, img, true));
      for (let i = 0; i < 4; i++)
        for (const v of ['', '-perfil', '-atras', '-blanco', '-mini', '-blanco-mini', '-detalle'])
          paths.add(partPhoto(p, i, v));
    } else {
      for (const folder of ['giros/', 'filamentos/', 'filamentos/vistas/', 'disenos/', 'disenos/detalle/']) {
        for (const suffix of folder.startsWith('disenos') ? ['', '-movil'] : [''])
          paths.add('/' + folder + pieceKey(p) + suffix + '.webp');
      }
    }
  }
  for (const path of paths) {
    const m = await sharp(readFileSync(new URL('../public' + path, import.meta.url))).metadata();
    if (path.startsWith('/filamentos/vistas/')) assert.equal(Math.max(m.width, m.height), 184, path);
    else assert.ok(m.width > 150 && m.height > 70, path);
    if (/^\/(?:disenos|giros|filamentos)\/(?!vistas)/.test(path)) {
      assert.equal(m.width * 4, m.height * 6);
      assert.ok(m.hasAlpha);
    }
  }
});

test('La colección y 2B se compran en físico. Las dos descargas se asignan solo a sus SKU', () => {
  for (const p of pieces) {
    const price = prices[pieceKey(p)];
    assert.equal(designFor(p).whiteBaseOnly, true);
    assert.ok(price.painted > price.single && price.single > 0);
    for (const [variant, color] of [['single', 'Blanco'], ['painted', null], ['digital', null]]) {
      const r = resolveItem(p, variant, color);
      if (variant === 'digital' && !downloadable(p)) {
        assert.equal(r, null);
        assert.equal(fileFor(p), null);
        continue;
      }
      const expectedTotal = variant === 'digital' ? 22000 : price[variant];
      assert.equal(r.quote.unitPrice, expectedTotal);
      const order = orderFrom({ ...input, attempt: randomUUID(), pieceId: p.id, variant, color, expectedTotal,
        ...(variant === 'digital' ? { zone: 'digital', claimHash: 'a'.repeat(64) } : {}) }, p);
      assert.equal(order.total, expectedTotal);
      assert.equal(order.kind, variant === 'digital' ? 'digital' : 'physical');
      if (variant !== 'digital') assert.equal(order.file_path, null);
      else {
        assert.equal(order.file_path, pieceKey(p) + '/' + r.file.revision + '.zip');
        assert.match(r.file.revision, /^[0-9a-f]{20}$/);
        assert.equal(r.file.format, '3MF');
        assert.match(r.file.contents, /guía/);
        assert.ok(r.file.bytes > 1e6 && r.file.bytes < 50331648);
        assert.equal(fileFor({ ...p, id: randomUUID() }), null);
      }
      assert.equal(Number(paymentBody(order).items[0].unit_price), expectedTotal);
    }
    assert.equal(resolveItem(p, 'single', 'Azul'), null);
  }
});

test('Carrito mixto con colección, 2B y los dos archivos, sin crear transacciones', () => {
  const items = [
    selectionFor(set, resolveItem(set, 'painted').finish),
    selectionFor(nier, resolveItem(nier, 'single', 'Blanco').finish),
    ...[alien, predator].map(p => ({ pieceId: p.id, variant: 'digital', quantity: 1 })),
  ];
  const basket = resolveCart(items, pieces);
  assert.equal(basket.physical, 2);
  assert.equal(basket.digital, 2);
  assert.equal(preparationForOrder(basket.lines, pieces), 'duel');
  const expectedTotal = prices[pieceKey(set)].painted + prices[pieceKey(nier)].single + 44000;
  assert.equal(basket.subtotal, expectedTotal);
  const order = orderFrom({ ...input, attempt: randomUUID(), variant: 'cart', pieceId: items[0].pieceId,
    quantity: 4, claimHash: 'b'.repeat(64),
    prices: basket.lines.map(q => q.unitPrice), cart: encodeCart(items), expectedTotal }, pieces);
  assert.equal(order.total, expectedTotal);
  assert.deepEqual(order.download_paths, [fileFor(alien).path, fileFor(predator).path]);
  assert.equal(paymentBody(order).items.length, 4);
});
