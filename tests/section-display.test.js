import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import { catalogPage, homeWithLinks } from '../server/pages.js';
import { coverImage, sectionPoster } from '../src/catalog-media.js';
import { imageUrl } from '../src/catalog-data.js';
import { withPaths } from '../src/catalog-paths.js';
import { catalogSearch, collectionCopy } from '../src/collections.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const { sections: [section], pieces } = withPaths({
  sections: [{ id: 'bn', name: 'Blanco y negro' }],
  pieces: ['gato-de-schrodinger', 'taza-flotante', 'jarron-de-tulipanes', 'banca-de-corazones-con-farol']
    .map(key => ({ id: key, section_id: 'bn', title: key, model: 'giro/' + key, images: ['/media/' + key + '.webp'] })),
});
const home = row => load(homeWithLinks(html, { sections: [row], pieces }));
const page = (row, piece) => load(catalogPage(html, { sections: [row], pieces }, row, piece));
const graph = $ => JSON.parse($('script[type="application/ld+json"]').text())['@graph'];

test('La portada manual de una pieza reemplaza el panorama sin reordenar las fichas', () => {
  const row = { ...section, cover_piece_id: pieces[1].id };
  const $ = home(row);
  assert.equal($('.collection-poster picture').length, 0);
  assert.equal($('.poster-art').attr('src'), coverImage(pieces[1]));
  assert.equal($('.poster-credit').text(), pieces[1].title);
  assert.equal($('.collection-poster').attr('data-art'), 'blanco-y-negro');
  assert.equal(page(row)('.piece-tile').first().attr('href'), '/blanco-y-negro/gato-de-schrodinger/');
  const fallback = sectionPoster(section, pieces);
  assert.ok(fallback.panorama);
  assert.deepEqual(sectionPoster({ ...row, cover_piece_id: 'ausente' }, pieces), fallback);
  assert.deepEqual(sectionPoster(row, pieces.map(p => p === pieces[1] ? { ...p, section_id: 'otra' } : p)), fallback);
});

test('La portada subida se comparte solo en la colección y no puede apuntar a otra web', () => {
  const row = { ...section, cover_path: 'uploads/portada.webp', cover_alt: 'Piezas sobre una mesa' };
  const url = imageUrl(row.cover_path);
  const $ = home(row);
  assert.equal($('.poster-art').attr('src'), url);
  assert.equal($('.poster-art').attr('alt'), row.cover_alt);
  assert.equal($('.poster-credit').length, 0);
  const collection = page(row);
  assert.equal(collection('meta[property="og:image"]').attr('content'), url);
  assert.equal(collection('meta[property="og:image:alt"]').attr('content'), row.cover_alt);
  assert.equal(graph(collection)[0].image, url);
  assert.notEqual(page(row, pieces[0])('meta[property="og:image"]').attr('content'), url);
  assert.equal(sectionPoster({ ...row, cover_piece_id: pieces[1].id }, pieces).src, url);
  assert.equal(sectionPoster({ ...row, cover_path: 'https://example.com/img' }, pieces).src, '/colecciones/blanco-y-negro.webp');
  assert.equal(sectionPoster(section, []).src, '');
});

test('La personalización respeta los enlaces y se refleja en la búsqueda, migas y descripción', () => {
  const row = {
    ...section, card_title: 'Contrastes', card_caption: 'Un rincón del taller',
    page_heading: 'Formas en contraste', page_intro: 'Hechas en dos tonos.\nElige la tuya.',
    seo_title: 'Arte en dos tonos', seo_description: 'Esculturas bicolor para decorar la casa.',
  };
  const $ = home(row);
  assert.equal($('.collection-poster').attr('href'), '/blanco-y-negro/');
  assert.equal($('.collection-poster h3').text(), row.card_title);
  assert.equal($('.poster-credit').text(), row.card_caption);
  assert.ok(catalogSearch('Contrastes')(pieces[0], row));
  const collection = page(row);
  assert.equal(collection('#catalog-title').text(), row.page_heading + '.');
  assert.equal(collection('.collection-description').text(), row.page_intro);
  assert.equal(collection('title').text(), row.seo_title + ' | Capa a Capa 3D');
  assert.equal(collection('meta[name=description]').attr('content'), row.seo_description);
  assert.equal(graph(collection)[0].description, row.seo_description);
  const product = page(row, pieces[0]);
  assert.equal(product('.catalog-trail a').last().text(), row.card_title);
  assert.equal(product('h1').text(), pieces[0].title);
  assert.equal(graph(product).at(-1).itemListElement[1].name, row.card_title);
  const defaults = collectionCopy({ ...section, page_intro: '  ', seo_description: null }, pieces.length);
  assert.match(defaults.intro, /4 diseños/);
  assert.match(defaults.description, /4 figuras/);
});

test('Los textos del panel son literales en el HTML y en los datos del catálogo', () => {
  const text = '</title></script><i id="marca"> & "';
  const row = { ...section, card_title: text, card_caption: text, cover_alt: text,
    page_heading: text, page_intro: text, seo_title: text, seo_description: text };
  const $ = home(row);
  assert.equal($('#marca').length, 0);
  assert.equal($('.collection-poster h3').text(), text);
  assert.equal($('.poster-credit').text(), text);
  assert.equal($('.poster-art').attr('alt'), text);
  const collection = page(row);
  assert.equal(collection('#marca').length, 0);
  assert.equal(collection('.collection-description').text(), text);
  assert.equal(graph(collection)[0].description, text);
  assert.equal(JSON.parse(collection('#catalog-data').text()).sections[0].card_title, text);
});
