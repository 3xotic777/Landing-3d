import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { withPaths } from '../src/catalog-paths.js';
import { designFor, includesShelf, pieceKey } from '../src/finishes.js';
import { physicalOffer } from '../src/product-offer.js';
import { catalogSearch, accessoryGroup } from '../src/collections.js';
import { fileFor, resolveItem, totals } from '../src/purchase.js';
import { decodeCart, encodeCart, resolveCart } from '../src/cart.js';
import { siestaId } from '../src/siesta.js';
import { resolveBasket } from '../src/siesta-cart.js';
import { imageAlt, initialQuote } from '../src/catalog-media.js';
import { replacementPath, matchPath } from '../server/catalog.js';
import { sitemap } from '../server/pages.js';
import files from '../src/print-files.json' with { type: 'json' };
import copy from '../server/product-copy.json' with { type: 'json' };

const keys = {
  Personajes: ['harry-potter-hedwig', 'hermione-crookshanks'],
  Videojuegos: ['teemo-explorador', 'veigar-hechicero'],
  Accesorios: [
    'portacelular-bonsai', 'portacelular-eclipse', 'portacelular-kraken', 'portacelular-orbita',
    'portacelular-draco', 'soporte-ps5-ronin', 'organizador-arcade', 'separador-fenix', 'separador-gato',
    'carcasa-brisa-tropical', 'carcasa-pixel-rush', 'soporte-portal-arcade', 'soporte-costa-neon',
  ],
  'Hogar, decoración y plantas': ['repisa-fortaleza', 'repisa-shiro', 'repisa-zahara', 'jarron-lirio-de-seda'],
  'Blanco y negro': ['castillo-luna', 'castillo-invierno', 'castillo-niebla'],
};
const sections = Object.keys(keys).map(name => ({ name, id: name }));
const model = key => ({
  id: key, title: copy[key].name, model: 'giro/' + key,
  images: ['', '-perfil', '-reverso', '-detalle'].map(s => '/media/' + key + s + '.webp'),
});
const data = withPaths({
  sections,
  pieces: sections.flatMap(s => keys[s.id].map(key => ({ ...model(key), section_id: s.id }))),
});
const search = query => data.pieces.filter(p => catalogSearch(query)(p, sections.find(s => s.id === p.section_id)));

test('Accesorios separa 5 celulares, 5 controles, 1 organizador y 2 separadores', () => {
  const items = data.pieces.filter(p => p.sectionSlug === 'accesorios');
  for (const [group, total] of Object.entries({ Celulares: 5, Controles: 5, Juegos: 1, Lectura: 2 })) {
    assert.equal(items.filter(p => accessoryGroup(p) === group).length, total);
  }
  assert.equal(search('soportes para celulares').length, 5);
  assert.equal(search('controles PS5').length, 5);
  assert.equal(search('repisas castillo').length, 3);
  assert.equal(search('LoL').length, 2);
  assert.equal(search('Harry Potter').length, 2);
  assert.equal(search('marcapáginas').length, 2);
});

test('Los enlaces anteriores llevan a la ficha correcta y el mapa usa solo la ruta nueva', () => {
  const xml = sitemap(data);
  for (const key of keys.Accesorios.slice(-4)) {
    const from = '/videojuegos/' + key + '/';
    const to = '/accesorios/' + key + '/';
    assert.equal(replacementPath(data, matchPath(from)), to);
    assert.ok(!xml.includes(from) && xml.includes(to));
  }
  const route = matchPath('/hogar-decoracion-y-plantas/jarron-marea/');
  assert.equal(replacementPath(data, route), '/hogar-decoracion-y-plantas/jarron-lirio-de-seda/');
  assert.equal(replacementPath({ pieces: [] }, route), null);
  assert.equal(replacementPath(data, matchPath('/videojuegos/jefe-maestro-halo/')), null);
});

test('Los dos Mario separan la piel del marfil y ofrecen una vista de detalle', () => {
  for (const key of ['mario-clasico', 'mario-aventura']) {
    const d = designFor(model(key));
    assert.equal(new Set(d.inks.map(ink => ink[1])).size, 5);
    assert.deepEqual(d.inks.find(ink => ink[0] === 'Piel durazno'), ['Piel durazno', '#FF9965', 'Rostro, nariz y orejas']);
    assert.ok(d.inks.find(ink => ink[0] === 'Marfil')[2].includes('Guantes'));
    assert.ok(d.mobileSheet && d.detailView);
  }
});

test('Harry y Hermione entregan su propio ZIP de taller sin cambiar los precios de las figuras', () => {
  const figures = [
    ['harry-potter-hedwig', '5540f6c1-0167-4788-a3c8-848e275c342e', 12000, 47000, 156000],
    ['hermione-crookshanks', '859d2e1b-ce34-4644-a72f-70f71a8289f2', 13000, 52000, 162000],
  ];
  const pieces = figures.map(([key, id]) => ({ ...model(key), id }));
  const selections = pieces.map(p => ({ pieceId: p.id, variant: 'digital', quantity: 1 }));
  for (const [i, piece] of pieces.entries()) {
    const [key, , price, single, design] = figures[i];
    const { file, quote } = resolveItem(piece, 'digital');
    assert.equal(file.path, key + '/' + files[key].revision + '.zip');
    assert.equal(file.format, 'STL + 3MF');
    assert.match(file.projects, /SPARKX i7.*[Mm]arfil.*4 colores/);
    assert.equal(fileFor({ ...piece, id: pieces[1 - i].id }), null);
    assert.equal(quote.unitPrice, price);
    assert.equal(totals(price, 1, 'digital').shipping, 0);
    assert.equal(resolveItem(piece, 'single', 'Blanco').quote.unitPrice, single);
    assert.equal(resolveItem(piece, 'design').quote.unitPrice, design);
  }
  const basket = resolveCart(decodeCart(encodeCart(selections)), pieces);
  assert.equal(basket.subtotal, 25000);
  assert.equal(basket.digital, 2);
  assert.equal(basket.physical, 0);
  assert.notEqual(fileFor(pieces[0]).revision, fileFor(pieces[1]).revision);
});

test('El ajuste de pintura se respeta en la ficha y en el pago sin encarecer el blanco ni la descarga', () => {
  for (const [key, variant, price, single] of [
    ['mario-aventura', 'design', 119000, 52000], ['mario-clasico', 'design', 124000, 63000],
    ['link-bosque', 'painted', 208000, 62000], ['goku-namek', 'design', 180000, 63000],
  ]) {
    const piece = { ...model(key), id: files[key]?.id ?? key, price_design: price };
    assert.equal(initialQuote(piece).unitPrice, price, key);
    assert.equal(resolveItem(piece, variant, null).quote.unitPrice, price, key);
    assert.equal(resolveItem(piece, 'single', 'Blanco').quote.unitPrice, single, key);
    if (key === 'goku-namek') assert.equal(resolveItem(piece, 'digital', null).quote.unitPrice, 16000);
  }
  const owl = { id: siestaId(18), title: 'Búho', images: ['/media/siesta-18.webp'], price_design: 10000 };
  assert.equal(designFor(owl).inks.length, 5);
  assert.equal(initialQuote(owl).unitPrice, 10000);
  const items = [false, true].map(white => ({ number: 18, white, fixed: false, quantity: 1 }));
  assert.equal(resolveBasket(items, [owl]).subtotal, 15000);
});

test('En esta colección, las repisas de castillo tienen el mismo plazo en la tienda y en Google', () => {
  for (const piece of data.pieces) {
    const shelf = pieceKey(piece).startsWith('repisa-');
    for (const q of [initialQuote(piece), resolveItem(piece, 'single', 'Blanco').quote]) {
      const delivery = physicalOffer('https://capaco3d.com/', q).shippingDetails.deliveryTime;
      assert.match(q.note, shelf ? /20 a 30 días hábiles/ : /5 a 15 días hábiles/);
      assert.ok(q.note.includes(delivery.description));
      assert.equal(delivery.handlingTime.minValue, shelf ? 18 : 3);
      assert.equal(delivery.handlingTime.maxValue, shelf ? 25 : 10);
      assert.equal(delivery.transitTime.minValue, 2);
      assert.equal(delivery.transitTime.maxValue, 5);
    }
    const line = { pieceId: piece.id, variant: 'single', unitPrice: 10000 };
    assert.equal(includesShelf([line], data.pieces), shelf);
    assert.equal(includesShelf([{ ...line, variant: 'digital' }], data.pieces), false);
    assert.equal(includesShelf([{ ...line, unitPrice: null }], data.pieces), false);
  }
});

test('Las veinte novedades tienen fotos, dos giros de 24 ángulos y precios válidos en el pago', async () => {
  const newPieces = data.pieces.filter(p => !keys.Accesorios.slice(-4).includes(pieceKey(p)));
  assert.equal(newPieces.length, 20);
  const info = path => sharp(readFileSync(new URL('../public' + path, import.meta.url))).metadata();
  for (const piece of newPieces) {
    const key = pieceKey(piece);
    const d = designFor(piece);
    assert.ok(d.detailView && d.mobileSheet && d.defaultDesign, key);
    if (key.startsWith('castillo-')) assert.ok(d.monochrome && d.inks.length === 2);
    if (key.startsWith('repisa-')) assert.equal(d.detailLabel, 'Sin libros');
    if (key.startsWith('portacelular-')) assert.equal(d.detailLabel, 'Sin celular');
    const quote = initialQuote(piece);
    assert.ok(quote.unitPrice > 0 && quote.size.endsWith(' cm'));
    assert.equal(resolveItem(piece, 'design', null).quote.unitPrice, quote.unitPrice);
    assert.ok(resolveItem(piece, 'single', 'Blanco').quote.unitPrice > 0);
    assert.equal(resolveItem(piece, 'digital', null), null);
    for (const path of piece.images) {
      assert.ok(imageAlt(piece, path).length > 12);
      assert.equal((await info(path)).format, 'webp');
      if (d.studio) assert.ok((await info(path.replace('/media/', '/filamentos/fotos/'))).width > 0);
    }
    for (const name of ['giros/', 'filamentos/', 'disenos/', 'disenos/detalle/']) {
      for (const suffix of name.startsWith('disenos') ? ['', '-movil'] : ['']) {
        const image = await info('/' + name + key + suffix + '.webp');
        assert.equal(image.width / 6, image.height / 4);
        assert.ok(image.width >= 6 * 480 && image.hasAlpha);
      }
    }
  }
});
