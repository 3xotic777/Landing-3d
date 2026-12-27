import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio/slim';
import sharp from 'sharp';
import { withPaths } from '../src/catalog-paths.js';
import { catalogSearch } from '../src/collections.js';
import { designFor, pieceKey } from '../src/finishes.js';
import { imageAlt, initialQuote } from '../src/catalog-media.js';
import { fileFor, resolveItem, totals } from '../src/purchase.js';
import { encodeCart, decodeCart, resolveCart } from '../src/cart.js';
import { homeWithLinks, sitemap } from '../server/pages.js';
import copy from '../server/product-copy.json' with { type: 'json' };
import files from '../src/print-files.json' with { type: 'json' };

const items = [
  ['spider-man-con-audifonos', 3, 34000, 254000, 9000],
  ['spider-man-miles-morales', 4, 39000, 257000, 10000],
  ['spider-man-simbionte', 3, 39000, 130000, 10000],
];
const catalog = withPaths({
  sections: [{ id: 'p', name: 'Personajes' }],
  pieces: items.map(([key]) => ({
    model: 'giro/' + key, title: copy[key].name, id: files[key].id, section_id: 'p',
    images: ['', '-perfil', '-reverso', '-detalle'].map(x => '/media/' + key + x + '.webp'),
  })),
});

test('Spider-Man con audífonos ilustra la tarjeta de Personajes aunque Paimon aparezca antes', () => {
  const paimon = { section_id: 'p', title: 'Paimon', model: 'coleccion/figura-anime', images: ['/media/figura-anime.webp'] };
  const data = { ...catalog, pieces: [paimon, ...catalog.pieces] };
  const $ = load(homeWithLinks('<div id="collection-wall"></div>', data));
  const card = $('#collection-wall a[href="/personajes/"][data-art="personajes"]');
  assert.equal(card.find('img').attr('src'), '/media/spider-man-con-audifonos.webp');
  assert.match(card.find('img').attr('alt'), /Spider-Man con audífonos/);
  assert.equal(card.find('.poster-credit').text(), 'Spider-Man con audífonos');
  assert.equal(card.find('.poster-count').text(), '4 piezas');
});

test('Las tres figuras aparecen por nombre, personaje y URL canónica', () => {
  const xml = sitemap(catalog);
  const search = q => catalog.pieces.filter(p => catalogSearch(q)(p, catalog.sections[0])).map(pieceKey);
  for (const q of ['Spider-Man', 'Spiderman', 'hombre araña']) assert.equal(search(q).length, 3);
  for (const [i, q] of ['Peter Parker', 'Miles Morales', 'Venom'].entries()) {
    const key = items[i][0];
    assert.deepEqual(search(q), [key]);
    assert.ok(xml.includes('<loc>https://capaco3d.com/personajes/' + key + '/</loc>'));
    for (const photo of catalog.pieces[i].images) assert.ok(xml.includes(photo));
  }
  assert.doesNotMatch(xml, /\.zip|print-files|\.3mf/i);
});

test('Cada descarga corresponde a su figura y se cobra una sola vez sin envío', () => {
  for (const [i, p] of catalog.pieces.entries()) {
    const [key, colors, single, design, digital] = items[i];
    assert.equal(designFor(p).inks.length, colors);
    assert.equal(initialQuote(p).unitPrice, design);
    assert.equal(resolveItem(p, 'design').quote.unitPrice, design);
    assert.equal(resolveItem(p, 'single', 'Negro').quote.unitPrice, single);
    assert.equal(resolveItem(p, 'digital').quote.unitPrice, digital);
    assert.equal(totals(digital, 1, 'digital').shipping, 0);
    assert.equal(totals(digital, 2, 'digital'), null);
    const file = fileFor(p);
    assert.equal(file.format, 'STL + 3MF');
    assert.equal(file.path, key + '/' + files[key].revision + '.zip');
    assert.equal(fileFor({ ...p, id: catalog.pieces[(i + 1) % 3].id }), null);
    const basket = ['digital', 'design'].map(variant => ({ pieceId: p.id, variant, quantity: 1 }));
    const resolved = resolveCart(decodeCart(encodeCart(basket)), [p]);
    assert.equal(resolved.digital, 1);
    assert.equal(resolved.physical, 1);
    assert.equal(resolved.subtotal, design + digital);
  }
});

test('El visor de color y el de filamento tienen 24 ángulos por figura', async () => {
  for (const p of catalog.pieces) {
    const key = pieceKey(p);
    for (const image of p.images) {
      assert.ok(imageAlt(p, image).length > 24);
      const picture = await sharp('public' + image).metadata();
      assert.ok(picture.hasAlpha && picture.width >= 1000);
    }
    for (const dir of ['disenos', 'disenos/detalle', 'giros', 'filamentos']) {
      for (const suffix of dir.startsWith('disenos') ? ['', '-movil'] : ['']) {
        const sheet = await sharp('public/' + dir + '/' + key + suffix + '.webp').metadata();
        assert.equal(sheet.width / 6, sheet.height / 4);
      }
    }
  }
});
