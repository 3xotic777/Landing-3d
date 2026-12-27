import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load } from 'cheerio';
import sharp from 'sharp';
import { collectionCopy, catalogSearch } from '../src/collections.js';
import { withPaths, piecePath } from '../src/catalog-paths.js';
import { designFor, designLabel, pieceKey } from '../src/finishes.js';
import { imageAlt, initialQuote } from '../src/catalog-media.js';
import { resolveItem, fileFor, totals } from '../src/purchase.js';
import { decodeCart, encodeCart, resolveCart } from '../src/cart.js';
import { catalogPage, sitemap } from '../server/pages.js';
import copy from '../server/product-copy.json' with { type: 'json' };
import files from '../src/print-files.json' with { type: 'json' };

const entries = [
  ['pasaje-de-los-gatos', 19, 'book nook', false],
  ['biblioteca-del-vals', 29, 'piano', false],
  ['bosque-de-amatista', 21, 'hongos', false],
  ['arrecife-del-nautilo', 10, 'pulpo', false],
  ['molino-de-los-cerezos', 17, 'sakura', true],
  ['invernadero-de-colibries', 26, 'colibrí', true],
];
const catalog = withPaths({
  sections: [{ name: 'Ecosistemas', id: 'eco' }],
  pieces: entries.map(([key]) => ({
    id: files[key].id, title: copy[key].name, model: 'giro/' + key, section_id: 'eco',
    description: copy[key].summary, credit: 'Capa a Capa 3D',
    images: ['', '-perfil', '-reverso', '-detalle'].map(x => '/media/' + key + x + '.webp'),
  })),
});
const section = catalog.sections[0];

test('Ecosistemas publica los seis modelos y sus vistas en el mapa del sitio', () => {
  const xml = sitemap(catalog);
  assert.match(xml, /https:\/\/capaco3d.com\/ecosistemas\//);
  assert.equal(collectionCopy(section, 6).card, 'Ecosistemas');
  for (const [idx, item] of catalog.pieces.entries()) {
    const [key, count, query, loop] = entries[idx];
    assert.equal(pieceKey(item), key);
    assert.equal(catalogSearch(query)(item, section), true);
    assert.equal(designFor(item).mechanism.loop, loop);
    assert.ok(xml.includes('<loc>https://capaco3d.com' + piecePath(section, item) + '</loc>'));
    assert.equal(files[key].kit.parts, count);
    for (const picture of item.images) assert.ok(xml.includes(picture));
  }
  assert.doesNotMatch(xml, /print-files|\.3mf|\.zip/i);
});

test('Una maqueta armada, su acabado y su descarga mantienen precios independientes', () => {
  const template = fs.readFileSync('index.html', 'utf8');
  const all = [];
  for (const [i, p] of catalog.pieces.entries()) {
    const file = fileFor(p);
    const single = resolveItem(p, 'single', 'Marfil') ?? resolveItem(p, 'single', 'Negro');
    const painted = resolveItem(p, 'design');
    assert.equal(initialQuote(p).unitPrice, painted.quote.unitPrice);
    assert.ok(painted.quote.unitPrice > single.quote.unitPrice);
    assert.equal(designLabel(designFor(p)), 'Pintada a mano');
    assert.equal(resolveItem(p, 'digital').quote.unitPrice, 22000);
    assert.equal(totals(file.price, 1, 'digital').shipping, 0);
    assert.equal(totals(file.price, 2, 'digital'), null);
    assert.equal(fileFor({ ...p, id: catalog.pieces[(i + 1) % 6].id }), null);
    assert.equal(file.format, '3MF');
    assert.equal(file.path, pieceKey(p) + '/' + file.revision + '.zip');
    const pair = ['digital', 'design'].map(variant => ({ pieceId: p.id, variant, quantity: 1 }));
    const basket = resolveCart(decodeCart(encodeCart(pair)), [p]);
    assert.equal(basket.physical, 1);
    assert.equal(basket.digital, 1);
    assert.equal(basket.subtotal, file.price + painted.quote.unitPrice);
    all.push(pair[0]);
    const $ = load(catalogPage(template, catalog, section, p, { entries: [], count: 0, average: 0 }));
    assert.equal($('meta[property="product:price:amount"]').attr('content'), String(painted.quote.unitPrice));
    assert.equal($('link[rel=canonical]').attr('href'), 'https://capaco3d.com' + piecePath(section, p));
    assert.equal($('#feature-title').text(), p.title);
    assert.ok($('#figure-file').attr('href').includes('acabado=digital'));
    assert.equal($('a[href*=".zip"]').length, 0);
    assert.equal($('meta[name=robots][content*="noindex"]').length, 0);
  }
  const combined = resolveCart(decodeCart(encodeCart(all)), catalog.pieces);
  assert.equal(combined.digital, 6);
  assert.equal(combined.subtotal, 132000);
});

test('Cada mecanismo aporta 24 vistas y cada ZIP tres opciones con consumo y tiempo', async () => {
  let count = 0;
  for (const p of catalog.pieces) {
    const key = pieceKey(p);
    const { kit } = files[key];
    for (const j of ['tanda', 'marfil', 'color']) {
      const { plates, grams, minutes } = kit[j];
      assert.ok(Number.isInteger(plates) && plates > 0 && grams > 0 && Number.isInteger(minutes) && minutes > 0);
      count += plates;
      const ref = await sharp('public/disenos/impresion/' + key + '-' + j + '.webp').metadata();
      assert.ok(ref.width === ref.height && ref.width >= 640 && ref.hasAlpha);
    }
    assert.equal(kit.marfil.plates, kit.color.plates);
    assert.ok(kit.tanda.grams < kit.color.grams);
    for (const image of p.images) {
      const a = await sharp('public' + image).metadata();
      assert.ok(a.width > 1000 && a.width === a.height);
      // Un primer plano puede ocupar todo el encuadre sin píxeles transparentes.
      if (!image.endsWith('-detalle.webp')) assert.ok(a.hasAlpha);
      else assert.ok(a.channels >= 3);
      assert.ok(imageAlt(p, image).length > 25);
    }
    for (const group of ['giros', 'filamentos', 'disenos', 'disenos/detalle']) {
      for (const tail of group.startsWith('disenos') ? ['', '-movil'] : ['']) {
        const x = await sharp('public/' + group + '/' + key + tail + '.webp').metadata();
        assert.equal(x.width / 6, x.height / 4);
        assert.ok(x.width / 6 >= 480);
      }
    }
  }
  assert.equal(count, 100);
});
