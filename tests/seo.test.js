import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage, homeWithLinks, sitemap } from '../server/pages.js';
import { coverImage, imageAlt } from '../src/catalog-media.js';
import { catalogSearch, collectionCopy } from '../src/collections.js';
import { withPaths, piecePath } from '../src/catalog-paths.js';
import { quoteFor, white } from '../src/finishes.js';
import { physicalOffer } from '../src/product-offer.js';
import { fileFor } from '../src/purchase.js';
import files from '../src/print-files.json' with { type: 'json' };
import previews from '../src/design-previews.json' with { type: 'json' };
import descriptions from '../server/product-copy.json' with { type: 'json' };

const key = 'maceta-plantosaurio';
const data = withPaths({
  sections: [{ id: 'a', name: 'Hogar, decoración y plantas' }, { id: 'b', name: 'Ingeniería' }],
  pieces: [
    { id: files[key].id, title: descriptions[key].name, section_id: 'a',
      model: 'giro/' + key, images: ['/media/' + key + '.webp'] },
    { id: '2', title: 'Jarrón Corazones', section_id: 'a', images: ['/media/corazones.webp'] },
    { id: files['motor-nema-17'].id, title: 'Soporte en L para motor NEMA 17', section_id: 'b',
      model: 'giro/motor-nema-17', images: ['/media/motor-nema-17.webp'] },
  ],
});
const [home, engineering] = data.sections;
const [maceta, hearts, motor] = data.pieces;
const html = homeWithLinks(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), data);
const render = (s, p) => load(catalogPage(html, data, s, p));
const graph = $ => JSON.parse($('script[type="application/ld+json"]').text())['@graph'];

test('Los títulos se dirigen a Colombia y la tarifa de envío sí distingue a Bogotá', () => {
  const front = load(html);
  const custom = load(readFileSync(new URL('../cotizar/index.html', import.meta.url), 'utf8'));
  for (const $ of [front, custom, render(engineering)]) {
    assert.match($('title').text(), /Colombia/);
    assert.equal($('meta[property="og:title"]').attr('content'), $('title').text());
    assert.doesNotMatch($('h1,h2,title').text(), /Bogot[aá]/i);
    assert.doesNotMatch($('meta[name="twitter:title"]').attr('content') || '', /Bogot[aá]/i);
  }
  assert.match(front('h1').text(), /Impresión 3D personalizada en Colombia/);
  assert.match(front('.hero .intro').text(), /gratis en Bogotá\s+y \$10\.000 al resto de Colombia/);
});

test('La ficha, la colección y el mapa enlazan la misma imagen con diseño y la tarifa física', () => {
  const $ = render(home, maceta);
  const [product, store, crumbs] = graph($);
  const url = 'https://capaco3d.com' + piecePath(home, maceta);
  const src = coverImage(maceta);
  assert.match(src, /-diseno\.webp$/);
  assert.equal($('h1').text(), maceta.title);
  assert.equal($('link[rel=canonical]').attr('href'), url);
  assert.equal($('#stage-image').attr('src'), src);
  assert.equal($('#stage-image').attr('alt'), imageAlt(maceta));
  assert.equal($('meta[property="og:image"]').attr('content'), product.image[0]);
  assert.equal(product.image[0], 'https://capaco3d.com' + src);
  assert.equal(product['@type'], 'Product');
  assert.equal(product.brand.name, store.name);
  assert.equal(product.manufacturer['@id'], store['@id']);
  assert.equal(product.mpn, maceta.id);
  const shipping = product.offers.shippingDetails;
  assert.equal(shipping.shippingDestination.addressCountry, 'CO');
  assert.equal(shipping.shippingRate.minValue, 0);
  assert.equal(shipping.shippingRate.maxValue, 10000);
  assert.match(shipping.description, /gratis en Bogotá/);
  assert.match(shipping.deliveryTime.description, /5 a 15 días hábiles/);
  assert.deepEqual(shipping.deliveryTime.handlingTime, {
    '@type': 'QuantitativeValue', minValue: 3, maxValue: 10, unitCode: 'DAY',
  });
  assert.deepEqual(shipping.deliveryTime.transitTime, {
    '@type': 'QuantitativeValue', minValue: 2, maxValue: 5, unitCode: 'DAY',
  });
  const policy = product.offers.hasMerchantReturnPolicy;
  assert.equal(policy.applicableCountry, 'CO');
  assert.equal(policy.merchantReturnDays, 5);
  assert.equal(policy.returnPolicyCategory, 'https://schema.org/MerchantReturnFiniteReturnWindow');
  assert.equal(policy.itemDefectReturnFees, 'https://schema.org/FreeReturn');
  assert.equal(policy.merchantReturnLink, 'https://capaco3d.com/devoluciones/');
  assert.equal(policy.merchantReturnLink, store.hasMerchantReturnPolicy.merchantReturnLink);
  assert.ok($('.piece-links a[href="/devoluciones/"]').length);
  assert.ok(!product.review && !product.aggregateRating);
  assert.ok(!$('#review-list li').length);
  assert.ok($('#figure-price .price-note').text().includes(shipping.deliveryTime.description));
  assert.doesNotMatch($('#figure-file').text(), /días/);
  assert.equal(product.offers.price, 56000);
  assert.equal(product.offers.priceCurrency, 'COP');
  assert.equal(product.offers.seller['@id'], store['@id']);
  assert.equal(product.offers.url, url);
  assert.equal(crumbs.itemListElement.at(-1).item, url);
  assert.equal($('#figure-price .price-amount').text(), '$56.000 COP');
  assert.equal($('#figure-file b').text(), '$10.000 COP');
  assert.notEqual(fileFor(maceta).price, product.offers.price);
  assert.equal(physicalOffer(url, quoteFor(maceta, white())).price, 42000);
  assert.equal(physicalOffer(url, quoteFor(maceta, { mix: true, slots: [1, 2] })), undefined);
  const collection = render(home);
  const list = graph(collection)[0].mainEntity;
  assert.equal(list.numberOfItems, 2);
  assert.equal(list.itemListElement[0].image, product.image[0]);
  assert.equal(collection('.piece-tile img').first().attr('src'), src);
  assert.ok(sitemap(data).includes('<loc>' + url + '</loc><image:image><image:loc>' + product.image[0]));
  assert.equal(load(html)('.print-sample img').first().attr('src'), src);
});

test('El mapa conserva las fechas de las esculturas y refleja la nueva fecha de Personajes', () => {
  const sample = withPaths({
    sections: [{ id: 'p', name: 'Personajes' }],
    pieces: ['Áurea · Ángel biomecánico', 'Nácar · Reina biomecánica', 'Ángel del ocaso']
      .map((title, i) => ({ id: String(i), title, section_id: 'p', images: ['/media/escultura.webp'] })),
  });
  const xml = sitemap(sample);
  for (const slug of ['aurea-angel-biomecanico', 'nacar-reina-biomecanica']) {
    const url = 'https://capaco3d.com/personajes/' + slug + '/';
    assert.ok(xml.includes('<loc>' + url + '</loc><lastmod>2026-12-30</lastmod><image:image>'));
  }
  assert.ok(xml.includes('<loc>https://capaco3d.com/personajes/</loc><lastmod>2027-01-02</lastmod>'));
  assert.equal(xml.split('<lastmod>').length - 1, 3);
});

test('Las tarifas de ingeniería y las cotizaciones conservan sus restricciones', () => {
  const $ = render(engineering, motor);
  assert.equal($('#piece-design[hidden]').length, 1);
  assert.equal(graph($)[0].offers.price, 19000);
  assert.equal(graph($)[0].color, 'Turquesa');
  const request = render(home, hearts);
  assert.equal(graph(request)[0]['@type'], 'Service');
  assert.equal(graph(request)[0].offers, undefined);
  assert.equal(request('meta[property="product:price:amount"]').length, 0);
  assert.equal(request('#figure-price .price-amount').text(), 'A cotizar');
});

test('Personajes enlaza el Ángel del ocaso con su diseño, oferta física y descarga aparte', () => {
  const key = 'angel-del-ocaso';
  const sample = withPaths({
    sections: [{ id: 'p', name: 'Personajes' }],
    pieces: [{ id: files[key].id, title: 'Ángel del ocaso', section_id: 'p',
      model: 'giro/' + key, images: ['/media/angel-del-ocaso-blanco.webp', '/media/angel-del-ocaso-frente.webp'] }],
  });
  const path = '/personajes/angel-del-ocaso/';
  const canonical = 'https://capaco3d.com' + path;
  const list = load(catalogPage(html, sample, sample.sections[0]));
  const $ = load(catalogPage(html, sample, sample.sections[0], sample.pieces[0]));
  assert.equal(list('.piece-tile').attr('href'), path);
  assert.match(list('.piece-tile img').attr('src'), /-diseno\.webp$/);
  assert.equal($('link[rel=canonical]').attr('href'), canonical);
  assert.equal($('#mix-colors[hidden]').length, 1);
  assert.equal($('#single-color').text(), 'En blanco');
  assert.equal($('#piece-design[aria-pressed=true]').text(), 'Con diseño');
  assert.equal($('#figure-price .price-amount').text(), '$190.000 COP');
  assert.equal($('#figure-file b').text(), '$70.000 COP');
  assert.match($('#figure-file').attr('href'), /acabado=digital$/);
  assert.match($('#figure-note').text(), /iluminación/);
  assert.equal(graph($)[0].offers.price, 190000);
  assert.equal(graph($)[0].image[0], 'https://capaco3d.com/media/angel-del-ocaso-diseno.webp');
  assert.equal(sitemap(sample).split('<loc>' + canonical + '</loc>').length, 2);
  assert.doesNotMatch(sitemap(sample), /\.(zip|glb|3mf|stl)|\/pago\//i);
  assert.ok(catalogSearch('angel 3d')(sample.pieces[0], sample.sections[0]));
});

test('Las portadas en color existen y se respeta una imagen reemplazada por el taller', () => {
  for (const [original, preview] of Object.entries(previews)) {
    for (const src of [original, preview])
      assert.ok(existsSync(new URL('../public' + src, import.meta.url)), src);
    assert.doesNotMatch(imageAlt(maceta, preview), /, modelo en 3D$/);
  }
  const changed = { ...maceta, images: ['uploads/nueva.webp'], title: 'Maceta nueva' };
  assert.match(coverImage(changed), /\/uploads\/nueva\.webp$/);
  assert.equal(imageAlt(changed), 'Maceta nueva, modelo en 3D');
  assert.match(render(home, changed)('title').text(), /Maceta nueva/);
});

test('El buscador entiende nombres de portada, el orden de las palabras y referencias de motor', () => {
  const section = { name: 'Blanco y negro', slug: 'blanco-y-negro' };
  assert.equal(catalogSearch('Blanco y negro 3D')({ title: 'Taza flotante' }, section), true);
  assert.equal(catalogSearch('figuras en negro y blanco')({ title: 'Taza flotante' }, section), true);
  assert.equal(catalogSearch('impresión 3D en blanco y negro')(motor, engineering, 'Motores'), false);
  assert.equal(catalogSearch('macetas impresas en 3D')(maceta, home), true);
  assert.equal(catalogSearch('soportes para motores NEMA17')(motor, engineering, 'Motores'), true);
  assert.equal(catalogSearch('NEMA 23')(motor, engineering, 'Motores'), false);
  assert.match(collectionCopy(section, 13).intro, /13 diseños/);
});
