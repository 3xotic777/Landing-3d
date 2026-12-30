import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage, sitemap } from '../server/pages.js';
import { withPaths } from '../src/catalog-paths.js';
import { catalogSearch } from '../src/collections.js';
import { samples } from '../src/tag-samples.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { nameId, nameExamples, validTag, cleanName, tagLabel, validName } from '../src/name-tag.js';
import { tagOutline } from '../src/tag-outline.js';
import { quoteFor, white } from '../src/finishes.js';
import { resolveItem, purchaseUrl } from '../src/purchase.js';
import { siestaId } from '../src/siesta.js';
import { addSelection, cartMessage, cartUrl, decodeCart, encodeCart, resolveCart } from '../src/cart.js';
import { orderFrom, paymentBody } from '../supabase/functions/mercado-pago/orders.js';

const piece = { id: nameId, title: 'Llavero con nombre', images: ['/media/llavero-con-nombre.webp'],
  sectionSlug: 'llaveritos', model: null };
const panda = { id: siestaId(1), title: 'Panda', images: ['/media/siesta-01.webp'], sectionSlug: 'llaveritos' };
const lines = nameExamples.map(t => ({ ...t, variant: 'name', pieceId: nameId, quantity: 1 }));

test('La personalización es obligatoria y no acepta una variante genérica ni importes del navegador', () => {
  assert.equal(quoteFor(piece, white()).unitPrice, 7000);
  assert.equal(purchaseUrl(piece, white()), null);
  assert.equal(resolveItem(piece, 'single', 'Blanco'), null);
  const first = lines[0];
  for (const diff of [{ name: '' }, { name: '     ' }, { name: 'Ana  Sofía' }, { name: 'Ana3' },
    { name: ' <b> ' }, { name: 'Luz\n' }, { name: 'a'.repeat(15) }, { letters: first.base },
    { style: 3 }, { mark: 4 }, { base: -1 }, { base: 10 }, { base: '1' }, { variant: 'single', slots: [0] },
    { slots: [] }, { pieceId: panda.id }, { variant: 'digital' }]) {
    assert.equal(encodeCart([{ ...first, ...diff }]), null);
  }
  assert.equal(resolveCart([{ ...first, unitPrice: 1 }], [piece]).subtotal, 7000);
  assert.equal(decodeCart('n012161-0'), null);
  assert.equal(decodeCart('n011161-1'), null);
  assert.equal(cleanName('  Jose\u0301   Mari\u0301a  '), 'José María');
  assert.ok(validName('María Fernanda'));
});

test('Separa nombres, adornos, letras y colores y admite los animalitos en el mismo pedido', () => {
  let draft = lines;
  for (const diff of [{ name: 'Íñigo' }, { style: 2 }, { base: 4 }, { letters: 1 }, { mark: 2 }])
    draft = addSelection(draft, { ...lines[0], ...diff }).lines;
  draft = addSelection(draft, lines[0]).lines;
  assert.equal(draft.length, 9);
  assert.equal(draft[0].quantity, 2);
  draft.push({ number: 1, fixed: true, white: false, quantity: 1 });
  assert.deepEqual(decodeCart(encodeCart(draft)), draft);
  const basket = resolveCart(draft, [piece, panda]);
  assert.equal(basket.quantity, 11);
  assert.equal(basket.subtotal, 75000);
  assert.equal(basket.physical, 11);
  assert.equal(basket.digital, 0);
  assert.equal(cartUrl(draft), '/pago/#carrito=' + encodeCart(draft));
  assert.ok(cartMessage(basket, '$75.000').includes(tagLabel(lines[2])));
});

test('El comprobante y el taller conservan cada personalización y el precio de 7.000 COP', () => {
  const req = { attempt: randomUUID(), variant: 'cart', pieceId: nameId, quantity: lines.length, consent: true,
    color: null, cart: encodeCart(lines), prices: lines.map(() => 7000), expectedTotal: 28000,
    email: 'prueba@example.test', phone: '3000000000', name: 'Pedido de prueba',
    address: 'Calle de prueba 123', zone: 'bogota', department: '', city: '' };
  const order = orderFrom(req, [piece]);
  assert.equal(order.total, 28000);
  assert.equal(order.kind, 'physical');
  assert.equal(order.items[2].name, 'Juan José');
  assert.equal(order.items[3].label, '«Sofía» · Burbuja · Base Chicle · Letras Cereza · Corazón');
  assert.ok(JSON.stringify(paymentBody(order)).includes('JUAN JOSÉ'));
  assert.throws(() => orderFrom({ ...req, expectedTotal: 1 }, [piece]));
  assert.throws(() => orderFrom({ ...req, prices: lines.map(() => 5000) }, [piece]));
});

test('Los tres tipos construyen una base continua, el agujero y el texto con tildes', () => {
  for (const name of ['María Fernanda', 'Ñ', 'Güío', 'Luis Ángel', 'Mateo', 'ÁÉÍÓÚ', 'Peña', 'Juan José']) {
    for (const t of lines) {
      const tag = { ...t, name };
      assert.ok(validTag(tag));
      const { bounds, eye, text, base } = tagOutline(tag);
      assert.equal(eye.r, 2.45);
      assert.equal(base.length, 2);
      assert.ok(text.length > 0 && bounds.w < 106 && bounds.h < 38);
    }
  }
});

test('La página de nombres, los buscadores y la galería muestran una sola oferta personalizada', () => {
  const section = { id: 's', name: 'Llaveritos' };
  const data = withPaths({ sections: [section], pieces: [piece, panda].map(p => ({ ...p, section_id: 's' })) });
  const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const $ = load(catalogPage(template, data, section, data.pieces[0]));
  const product = JSON.parse($('script[type="application/ld+json"]').text())['@graph'][0];
  assert.equal(product.offers.price, 7000);
  assert.equal(product.offers.priceCurrency, 'COP');
  assert.equal(product.color, 'Dos colores a elección');
  assert.equal($('#figure-price .price-amount').text(), '$7.000 COP');
  assert.doesNotMatch($('meta[name=description]').attr('content'), /articulado|animal/);
  const canonical = 'https://capaco3d.com/llaveritos/llavero-con-nombre/';
  assert.equal($('link[rel=canonical]').attr('href'), canonical);
  assert.ok(sitemap(data).includes(canonical));
  assert.ok(catalogSearch('llaveros personalizados')(piece, section));
  assert.ok(!catalogSearch('articulados')(piece, section));
  assert.ok(catalogSearch('articulados')(panda, section));
  assert.equal(samples.length, 36);
  assert.ok(samples.every(validTag));
  assert.equal(new Set(samples.map(t => t.name)).size, 36);
});
