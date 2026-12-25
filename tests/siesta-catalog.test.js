import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage, homeWithLinks, sitemap } from '../server/pages.js';
import { withPaths } from '../src/catalog-paths.js';
import { catalogSearch } from '../src/collections.js';
import { designFor, initialFinish, quoteFor, white } from '../src/finishes.js';
import { fileFor, purchaseUrl } from '../src/purchase.js';
import { siestaCount, siestaId, siestaImage, siestaModel } from '../src/siesta.js';

const section = { id: 's', name: 'Llaveritos' };
const data = withPaths({
  sections: [section],
  pieces: Array.from({ length: siestaCount }, (_, i) => ({
    id: siestaId(i + 1), section_id: section.id, model: null,
    title: ({ 0: 'Panda', 19: 'Dragón', 20: 'Pato' })[i] || 'Animal ' + i,
    description: 'Modo Siesta', images: [siestaImage(i + 1)],
  })),
});
const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Llaveritos enlaza a todos los animalitos y comparte precio y dirección con la ficha y el mapa', () => {
  const home = homeWithLinks(template, data);
  const poster = load(home)('#collection-wall a[href="/llaveritos/"]');
  assert.equal(poster.attr('data-art'), 'llaveritos');
  assert.equal(poster.find('h3').text(), 'Llaveritos');
  const $ = load(catalogPage(home, data, section));
  assert.equal($('#catalogo[data-keychains] #piece-strip .piece-tile').length, siestaCount);
  assert.equal($('#piece-strip [href="/llaveritos/pato/"]').length, 1);
  assert.equal($('#piece-strip [href="/llaveritos/dragon/"]').length, 1);
  assert.equal($('#figure-price .price-amount').text(), '$5.000 COP');
  const product = load(catalogPage(home, data, section, data.pieces[0]));
  const [offer] = JSON.parse(product('script[type="application/ld+json"]').text())['@graph'];
  assert.equal(offer.offers.price, 5000);
  assert.equal(offer.offers.priceCurrency, 'COP');
  assert.equal(product('link[rel=canonical]').attr('href'), 'https://capaco3d.com/llaveritos/panda/');
  assert.equal(sitemap(data).match(/<loc>https:\/\/capaco3d.com\/llaveritos\//g)?.length, siestaCount + 1);
  assert.ok(sitemap(data).includes('<loc>https://capaco3d.com/llaveritos/pato/</loc>'));
  const duck = data.pieces.find(p => p.id === siestaId(21));
  const page = load(catalogPage(home, data, section, duck));
  assert.equal(page('link[rel=canonical]').attr('href'), 'https://capaco3d.com/llaveritos/pato/');
  assert.equal(JSON.parse(page('script[type="application/ld+json"]').text())['@graph'][0].offers.price, 5000);
  assert.equal(siestaModel(duck).inks.length, 4);
  assert.equal(siestaModel(duck).size, '5 × 3 × 2,2 cm');
  for (const q of ['pato', 'llavero patito', 'patito amarillo']) assert.ok(catalogSearch(q)(duck, section));
  assert.ok(!catalogSearch('patito')(data.pieces[0], section));
  for (const q of ['panda', 'llaveros', 'llaveritos', 'modo siesta']) {
    assert.ok(catalogSearch(q)(data.pieces[0], section));
  }
});

test('Cada modelo de Modo Siesta ofrece dos formas y dos acabados para venta física', () => {
  for (const [i, piece] of data.pieces.entries()) {
    assert.equal(fileFor(piece), null);
    assert.equal(purchaseUrl(piece, white()), null);
    const design = designFor(piece);
    assert.ok(design.inks.length >= 2);
    for (const finish of [initialFinish(design, piece), white()]) {
      const quote = quoteFor(piece, finish);
      assert.equal(quote.unitPrice, 5000);
      assert.equal(quote.size, siestaModel(piece).size);
      assert.ok(!quote.href.includes('undefined'));
    }
    for (const fixed of [true, false]) {
      const stem = String(i + 1).padStart(2, '0') + (fixed ? '-f.bin' : '-a.bin');
      assert.ok(existsSync(new URL('../public/siesta/' + stem, import.meta.url)), stem);
      for (const plain of [true, false]) {
        const src = siestaImage(i + 1, fixed, plain);
        assert.ok(existsSync(new URL('../public' + src, import.meta.url)), src);
      }
    }
  }
});
