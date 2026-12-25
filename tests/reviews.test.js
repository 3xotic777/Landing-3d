import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage } from '../server/pages.js';
import { withPaths } from '../src/catalog-paths.js';
import { reviewFields, publicReviews } from '../src/review-data.js';
import { reviewInput, reviewsHandler } from '../supabase/functions/resenas/handler.js';
import files from '../src/print-files.json' with { type: 'json' };

const key = 'motor-nema-17';
const data = withPaths({
  sections: [{ id: 'a', name: 'Ingeniería' }],
  pieces: [{ id: files[key].id, title: 'Soporte para motor', section_id: 'a', images: ['/media/' + key + '.webp'] }],
});
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const [piece] = data.pieces;
const input = { reference: crypto.randomUUID(), email: 'persona@example.invalid', pieceId: piece.id, author: 'Luz',
  body: 'Texto de prueba local.', rating: 4, consent: true };
const headers = { 'Content-Type': 'application/json', Origin: 'https://capaco3d.com' };
const request = (body = input, overrides = {}) => new Request('https://example.invalid/resenas',
  { method: 'POST', headers, body: JSON.stringify(body), ...overrides });

test('No se inventan reseñas ni notas aunque la consulta falle', async () => {
  assert.deepEqual(reviewFields(null), {});
  assert.deepEqual(reviewFields({ count: 0, entries: [], average: null }), {});
  assert.equal(await publicReviews({ rpc: () => { throw Error(); } }, piece.id), null);
  const $ = load(catalogPage(html, data, data.sections[0], piece, null));
  assert.equal($('#review-list').text(), '');
  assert.doesNotMatch($('script[type="application/ld+json"]').text(), /aggregateRating|reviewRating/);
  assert.ok($('#figure-price').text().includes('COP'));
});

test('El modelo, el promedio completo y las opiniones visibles coinciden sin exponer datos de compra', () => {
  const row = { author: "Luz O'Neil", rating: 2, body: 'Detalle <img src=x> & </script><script> en una pieza',
    created_at: '2026-12-25T02:00:00Z', kind: 'physical', order_id: input.reference, email: input.email };
  const page = { count: 8, average: 3.75, entries: [row, { ...row, author: 'Sol', rating: 5, kind: 'digital' }] };
  const output = catalogPage(html, data, data.sections[0], piece, page);
  const $ = load(output);
  const product = JSON.parse($('script[type="application/ld+json"]').text())['@graph'][0];
  assert.equal(product.aggregateRating.reviewCount, 8);
  assert.equal(product.aggregateRating.ratingValue, 3.75);
  assert.equal(product.review.length, 2);
  assert.equal(product.review[0].author.name, row.author);
  assert.equal(product.review[0].datePublished, '2026-12-24');
  assert.equal(product.review[0].reviewRating.ratingValue, 2);
  assert.equal(product.review[0].reviewBody, row.body);
  assert.equal($('#review-list li').length, 2);
  assert.equal($('#review-list li p').first().text(), row.body);
  assert.equal($('#review-list img, #review-list script').length, 0);
  assert.match($('#review-summary').text(), /3,75 de 5 · 8 reseñas/);
  assert.match($('#review-list').text(), /Archivo 3D/);
  assert.ok(!output.includes(input.reference) && !output.includes(input.email));
  const listing = load(catalogPage(html, data, data.sections[0], null, page));
  assert.doesNotMatch(listing('script[type="application/ld+json"]').text(), /aggregateRating|reviewRating/);
});

test('El cliente no decide la verificación, el tipo de compra, el estado ni el autor privado', async () => {
  let submitted;
  const handler = reviewsHandler(async data => { submitted = data; return 'pending'; });
  const result = await handler(request({ ...input, rating: 1, kind: 'both', status: 'published', paid: true }));
  assert.equal(result.status, 201);
  assert.deepEqual(submitted, { purchase: input.reference, target_piece: piece.id, buyer_email: input.email,
    display_name: 'Luz', stars: 1, comment_text: input.body });
  assert.deepEqual(await result.json(), { state: 'pending' });
  assert.equal(result.headers.get('cache-control'), 'no-store');
  for (const values of [{ rating: 0 }, { rating: '4' }, { rating: 6 }, { rating: 4.5 }, { author: ' ' },
    { body: '    ' }, { body: 'x'.repeat(801) }, { email: 'sin correo' }, { reference: 'x' },
    { consent: false }, { consent: 'on' }, { author: input.email }, { pieceId: '' }])
    assert.equal(reviewInput({ ...input, ...values }), null);
  for (const body of [input.email, input.reference, 'celular 300 123 4567', 'https://example.com'])
    assert.equal(reviewInput({ ...input, body }), 'private');
});

test('La función limita los datos de entrada y nunca devuelve las credenciales del comprador', async () => {
  const handle = reviewsHandler(async () => { throw new Error(input.email); });
  assert.equal((await handle(request(input, { method: 'OPTIONS', body: null }))).status, 204);
  assert.equal((await handle(request(input, { headers: { ...headers, Origin: 'https://example.com' } }))).status, 403);
  assert.equal((await handle(request(input, { body: 'n'.repeat(6400) }))).status, 422);
  assert.equal((await handle(request(input, { body: '{' }))).status, 422);
  assert.equal((await handle(request(input, { headers: { ...headers, 'Content-Type': 'text/plain' } }))).status, 415);
  const error = await handle(request());
  assert.equal(error.status, 503);
  assert.deepEqual(await error.json(), { state: 'unavailable' });
  for (const [state, code] of [['duplicate',409],['unverified',403]])
    assert.equal((await reviewsHandler(async () => state)(request())).status, code);
  const flood = reviewsHandler(async () => 'unverified');
  for (let i = 0; i < 15; i++) await flood(request());
  assert.equal((await flood(request())).status, 429);
});

test('Devoluciones distingue plazo comercial, garantía, retracto y transporte', () => {
  const $ = load(readFileSync(new URL('../devoluciones/index.html', import.meta.url), 'utf8'));
  assert.match($('#defectos').text(), /5 días calendario/);
  assert.match($('#defectos').text(), /reparamos la pieza sin costo/);
  assert.match($('#envios').text(), /3 a 10 días hábiles/);
  assert.match($('#envios').text(), /2 a 5 días hábiles/);
  assert.match($('#garantia').text(), /garantía legal/);
  assert.match($('#retracto').text(), /5 días hábiles/);
  assert.ok($('a[href^="mailto:capa3d@capaco3d.com"]').length);
  assert.ok($('a[href^="https://wa.me/"]').length);
});
