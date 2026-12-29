import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { load } from 'cheerio/slim';
import { withPaths, piecePath } from '../src/catalog-paths.js';
import { designFor, designLabel } from '../src/finishes.js';
import { catalogSearch } from '../src/collections.js';
import { assemblyGuide, initialQuote, sizeInquiry, imageAlt } from '../src/catalog-media.js';
import { resolveItem } from '../src/purchase.js';
import { sitemap, catalogPage } from '../server/pages.js';

const data = withPaths({
  sections: [{ name: 'Hogar, decoración y plantas', id: 'hogar' }],
  pieces: [{
    id: '4d69ab2d-19cd-4410-aa29-8402a0bdfab3', title: 'Repisa Junco', section_id: 'hogar', model: 'giro/repisa-junco',
    images: ['', '-perfil', '-reverso', '-detalle'].map(s => '/media/repisa-junco' + s + '.webp'),
  }],
});
const [p] = data.pieces;
const [section] = data.sections;
const item = designFor(p);
test('Junco diferencia el pedido de 100 cm de las cotizaciones personalizadas', () => {
  const quote = initialQuote(p);
  assert.equal(quote.unitPrice, 998000);
  assert.equal(quote.size, '100 × 19 × 10 cm');
  assert.equal(quote.variant, 'design');
  assert.equal(resolveItem(p, 'design').quote.unitPrice, quote.unitPrice);
  assert.equal(resolveItem(p, 'single', 'Negro').quote.unitPrice, quote.unitPrice);
  assert.equal(resolveItem(p, 'digital'), null);
  assert.equal(designLabel(item), 'Con diseño');
  assert.deepEqual(item.inks.map(t => t[1]), ['#2D3035', '#EAC99B']);
  assert.equal(item.mechanism.loop, false);
  assert.equal(catalogSearch('repisa escritorio')(p, section), true);
  assert.equal(catalogSearch('repisa castillo')(p, section), false);
  assert.equal(sizeInquiry({ model: 'giro/repisa-shiro' }), null);
  const link = new URL(sizeInquiry(p));
  assert.equal(link.hostname, 'wa.me');
  assert.match(link.searchParams.get('text'), /Junco.*___ cm/);
  assert.doesNotMatch(link.searchParams.get('text'), /998/);
  const page = load(catalogPage(fs.readFileSync('index.html', 'utf8'), data, section, p));
  assert.equal(page('#custom-size-link:not([hidden])').attr('href'), link.href);
  assert.equal(page('#figure-price .price-amount').text(), '$998.000 COP');
  assert.equal(page('#piece-design').text(), 'Con diseño');
  assert.equal(assemblyGuide(p), '/guias/repisa-junco.html');
  assert.equal(page('#assembly-guide-link:not([hidden])').attr('href'), assemblyGuide(p));
  assert.equal(assemblyGuide({ model: 'giro/repisa-shiro' }), null);
  const guide = fs.readFileSync('public' + assemblyGuide(p), 'utf8');
  assert.ok(guide.includes('51 piezas') && guide.includes('repisa-junco.pdf'));
  assert.equal((guide.match(/class="finish"/g) ?? []).length, 6);
  assert.doesNotMatch(guide, /\.3mf|\.stl|Users[\\/]|Precio del taller|\.blend/i);
  assert.equal(fs.readFileSync('public/guias/repisa-junco.pdf').subarray(0, 4).toString(), '%PDF');
  assert.equal(piecePath(section, p), '/hogar-decoracion-y-plantas/repisa-junco/');
  assert.ok(sitemap(data).includes('https://capaco3d.com' + piecePath(section, p)));
});
test('Junco conserva los giros, los cajones y las máscaras para elegir filamento', async () => {
  const meta = path => sharp('public' + path).metadata();
  for (const name of p.images) {
    assert.ok(imageAlt(p, name).length > 30);
    assert.ok((await meta(name)).hasAlpha);
    assert.ok((await meta(name.replace('/media/', '/filamentos/fotos/'))).hasAlpha);
  }
  for (const folder of ['giros/', 'filamentos/', 'disenos/', 'disenos/detalle/']) {
    for (const suffix of folder.includes('disenos') ? ['', '-movil'] : ['']) {
      const im = await meta('/' + folder + item.key + suffix + '.webp');
      assert.equal(im.width / 6, im.height / 4);
      assert.ok(im.hasAlpha && im.width / 6 >= 480);
    }
  }
});
