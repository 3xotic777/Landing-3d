import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import sharp from 'sharp';
import { withPaths, piecePath, sectionPath } from '../src/catalog-paths.js';
import { colors, designFor, engineeringSpec, initialFinish, quoteFor, white } from '../src/finishes.js';
import { filamentSheet, isTurntable, openingFrame, viewLabel } from '../src/turntable.js';
import engineering from '../src/engineering.json' with { type: 'json' };
import prices from '../src/piece-prices.json' with { type: 'json' };
import { matchPath } from '../server/catalog.js';
import { catalogPage, homeWithLinks, sitemap } from '../server/pages.js';

const data = withPaths({
  sections: [{ id: 'a', name: 'Dragones' }, { id: 'b', name: 'Admin' }],
  pieces: [
    { id: '1', title: 'Dragón de cristal', section_id: 'a', images: ['/media/dragon-cristal.webp'] },
    { id: '2', title: 'Dragon de cristal', section_id: 'a', images: ['uploads/dragon.webp'],
      description: 'Ver <escamas> & alas </script> en color.' },
  ],
});
const [section, empty] = data.sections;
const [one, two] = data.pieces;
const html = homeWithLinks(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), data);
const render = (s, p) => load(catalogPage(html, data, s, p));

test('Direcciones únicas, sin colisiones con rutas reservadas', () => {
  assert.equal(sectionPath(section), '/dragones/');
  assert.equal(piecePath(section, one), '/dragones/dragon-de-cristal/');
  assert.notEqual(piecePath(section, one), piecePath(section, two));
  assert.notEqual(sectionPath(empty), '/admin/');
  assert.equal(matchPath('/admin/'), null);
  assert.equal(matchPath('/api/cotizaciones'), null);
  assert.equal(matchPath('/cotizar/'), null);
  assert.equal(matchPath('/devoluciones/'), null);
  assert.equal(matchPath('/media/dragon.webp'), null);
  assert.equal(matchPath(piecePath(section, two)).piece, two.slug);
});

test('El mapa solo enlaza direcciones públicas y colecciones con piezas', () => {
  const xml = load(sitemap(data), { xmlMode: true });
  const pages = xml('loc').toArray().map(el => new URL(xml(el).text()).pathname);
  assert.deepEqual(pages, ['/', '/cotizar/', '/devoluciones/', '/dragones/', piecePath(section, one), piecePath(section, two)]);
  assert.equal(render(empty)('meta[name=robots]').attr('content'), 'noindex, follow');
});

test('Enlaces rastreables y títulos antes de iniciar el visor', () => {
  assert.equal(load(html)('#collection-wall a').attr('href'), '/dragones/');
  const $ = render(section);
  assert.equal($('h1').length, 1);
  assert.equal($('#piece-strip a').length, 2);
  assert.equal($('#piece-strip a').last().attr('href'), piecePath(section, two));
  assert.equal($('#print-film').length, 0);
});

test('La colección y su ficha muestran el mismo precio inicial antes de iniciar el visor', () => {
  for (const $ of [render(section), render(section, one)]) {
    assert.equal($('#figure-price .price-amount').text(), '$86.000 COP');
    assert.equal($('#figure-price .price-size').text(), '12,4 × 11,1 × 15 cm');
    assert.equal($('#single-color').attr('aria-pressed'), 'false');
    assert.equal($('#piece-design').attr('aria-pressed'), 'true');
    assert.equal($('#piece-design').text(), 'Con diseño');
    assert.match(new URL($('#figure-order').attr('href')).searchParams.get('text'), /\$86\.000 COP/);
  }
  const design = designFor(one);
  const next = quoteFor(one, { ...white(), design });
  assert.equal(next.amount, '$86.000 COP');
  assert.match(new URL(next.href).searchParams.get('text'), /Prisma boreal.*\$86\.000 COP/);
  assert.equal(quoteFor(one, { mix: false, slots: [3] }).amount, '$63.000 COP');
});

test('Las combinaciones y piezas sin tarifa se cotizan sin arrastrar un importe', () => {
  for (const slots of [[0], [1, 3, 2, 0]]) {
    const quote = quoteFor(one, { mix: true, slots });
    assert.equal(quote.amount, 'A cotizar');
    const text = new URL(quote.href).searchParams.get('text');
    assert.doesNotMatch(text, /\$/);
    if (slots.length > 1) assert.match(text, /Negro · Azul · Turquesa · Blanco/);
  }
  const $ = render(section, two);
  assert.equal($('#figure-price .price-amount').text(), 'A cotizar');
  assert.equal($('#figure-price .price-size').text(), '');
  assert.equal($('#piece-design[hidden]').length, 1);
});

test('Las 139 tarifas base incluyen precios en un color y en su acabado correspondiente', () => {
  assert.equal(Object.keys(prices).length, 139);
  let painted = 0;
  for (const [key, rates] of Object.entries(prices)) {
    const piece = { model: 'giro/' + key, title: key };
    const design = designFor(piece);
    assert.ok(design, key);
    assert.match(rates.size, /cm$/);
    const other = design.painted ? rates.painted : rates.design;
    if (design.painted) painted++;
    assert.ok(Number.isInteger(rates.single) && rates.single > 0, key);
    assert.ok(Number.isInteger(other) && other > 0, key);
    assert.equal(quoteFor(piece, white()).amount, '$' + rates.single.toLocaleString('es-CO') + ' COP');
    assert.equal(quoteFor(piece, { ...white(), design }).amount, '$' + other.toLocaleString('es-CO') + ' COP');
  }
  assert.equal(painted, 12);
});

test('Dos Link con el mismo nombre de acabado conservan sus tarifas por modelo', () => {
  for (const [key, expected] of [['link-accion', '$119.000 COP'], ['link-hyrule', '$122.000 COP']]) {
    const piece = { model: 'giro/' + key, title: 'Título actualizado' };
    const quote = quoteFor(piece, initialFinish(designFor(piece)));
    assert.equal(quote.label, 'Pintada a mano · Guardián de Hyrule');
    assert.equal(quote.amount, expected);
    const message = new URL(quote.href).searchParams.get('text');
    assert.ok(message.includes(expected));
    assert.doesNotMatch(message, /filamentos/i);
  }
});

test('Cotización por encargo e imágenes sin alterar el texto del panel', () => {
  const $ = render(section, two);
  const url = 'https://capaco3d.com' + piecePath(section, two);
  assert.equal($('h1').text(), two.title);
  assert.equal($('#feature-description').text(), two.description);
  assert.equal($('link[rel=canonical]').attr('href'), url);
  assert.equal(JSON.parse($('#catalog-data').text()).pieces[1].description, two.description);
  const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'];
  assert.equal(graph[0]['@type'], 'Service');
  assert.equal(graph[0].serviceOutput.name, two.title);
  assert.equal(graph[0].offers, undefined);
  assert.match(graph[0].image[0], /\/catalogo\/uploads\/dragon.webp$/);
  assert.equal(graph.find(x => x['@type'] === 'BreadcrumbList').itemListElement.at(-1).item, url);
});

test('Videojuegos e Ingeniería tienen portadas y fichas enlazadas desde el HTML y el mapa', () => {
  const sample = withPaths({
    sections: [{ id: 'v', name: 'Videojuegos' }, { id: 'i', name: 'Ingeniería' }],
    pieces: [
      { id: 'k', section_id: 'v', model: 'giro/kratos-guerrero', title: 'Kratos, guerrero nórdico',
        images: ['/media/kratos-guerrero.webp'] },
      { id: 'e', section_id: 'i', model: 'giro/escuadra-ranurada', title: 'Escuadra de montaje ranurada',
        images: ['/media/escuadra-ranurada.webp'] },
      { id: 'l', section_id: 'v', model: 'giro/link-bosque', title: 'Link y Navi en el bosque',
        images: ['/media/link-bosque.webp'] },
    ],
  });
  const home = load(homeWithLinks(html, sample));
  const games = home('#collection-wall a[data-art="videojuegos"]');
  assert.equal(games.find('.poster-art').attr('src'), '/colecciones/videojuegos.webp');
  assert.equal(games.find('.poster-credit').text(), 'Link y Navi en el bosque');
  assert.equal(games.find('.poster-count').text(), '2 piezas');
  const map = load(sitemap(sample), { xmlMode: true });
  const urls = map('loc').toArray().map(el => map(el).text());
  for (const [i, path] of ['/videojuegos/kratos-guerrero-nordico/', '/ingenieria/escuadra-de-montaje-ranurada/'].entries()) {
    const s = sample.sections[i];
    const page = load(catalogPage(html, sample, s, sample.pieces[i]));
    const url = 'https://capaco3d.com' + path;
    assert.equal(home('#collection-wall a').eq(i).attr('data-art'), s.slug);
    assert.equal(home('#collection-wall a').eq(i).attr('href'), sectionPath(s));
    assert.equal(page('link[rel=canonical]').attr('href'), url);
    assert.equal(page('.piece-tile').attr('href'), path);
    assert.equal(page('.drawing-quote[href="/cotizar/"]:not([hidden])').length, i);
    assert.equal(page('#piece-design').text(), i ? '' : 'Pintada a mano');
    assert.equal(page('#piece-design[hidden]').length, i);
    assert.equal(page('#figure-price .price-amount').text(), i ? '$26.000 COP' : '$142.000 COP');
    assert.ok(urls.includes(url));
    assert.ok(urls.includes('https://capaco3d.com' + sectionPath(s)));
  }
});

test('Ingeniería ofrece un color o combinación, incluso para una pieza nueva sin ficha técnica', () => {
  const sample = withPaths({
    sections: [{ id: 'i', name: 'Ingeniería' }],
    pieces: [...Object.keys(engineering), 'dragon-cristal'].map(key => ({
      section_id: 'i', id: key, title: key, model: 'giro/' + key, images: ['/media/' + key + '.webp'],
    })),
  });
  for (const piece of sample.pieces) {
    const spec = engineeringSpec(piece);
    const design = designFor(piece);
    assert.equal(design, null);
    const finish = initialFinish(design, piece);
    assert.equal(colors[finish.slots[0]][0], spec?.color || 'Blanco');
    const quote = quoteFor(piece, finish);
    assert.equal(quote.size, prices[piece.id]?.size || spec?.size || '');
    const previous = designFor({ ...piece, sectionSlug: 'otra' });
    if (previous) {
      assert.deepEqual(initialFinish(previous, piece), finish);
      assert.deepEqual(quoteFor(piece, { ...finish, design: previous }), quote);
    }
    assert.equal(quoteFor(piece, { mix: true, slots: [1, 2] }).amount, 'A cotizar');
    const $ = load(catalogPage(html, sample, sample.sections[0], piece));
    assert.equal($('#piece-design:not([hidden]), #design-legend:not([hidden])').length, 0);
    assert.equal($('#single-color[aria-pressed=true]').length, 1);
    assert.equal($('#finish-name').text(), spec?.color || 'Blanco');
    assert.equal($('#figure-price .price-size').text(), quote.size);
    assert.equal($('#figure-order').attr('href'), quote.href);
    assert.doesNotMatch(new URL(quote.href).searchParams.get('text'), /diseño/i);
    if (!prices[piece.id]) {
      assert.ok(quote.unitPrice >= 9000 && quote.unitPrice <= 38000);
      assert.match(quote.amount, /COP$/);
      assert.match(quote.size, / mm$/);
      assert.ok(new URL(quote.href).searchParams.get('text').includes(quote.size));
    }
  }
});

test('Cada referencia de Ingeniería incluye dos fotos, miniatura y dos atlas de 24 vistas', async () => {
  const meta = path => sharp(readFileSync(new URL('../public/' + path + '.webp', import.meta.url))).metadata();
  for (const [key, spec] of Object.entries(engineering)) {
    assert.ok(['Motores', 'Organizadores', 'Montaje', 'Electrónica'].includes(spec.group));
    for (const suffix of ['', '-detalle']) {
      const photo = await meta('media/' + key + suffix);
      assert.deepEqual([photo.width, photo.height], [1200, 920]);
    }
    for (const folder of ['filamentos', 'giros']) {
      const sheet = await meta(folder + '/' + key);
      assert.ok(sheet.hasAlpha && sheet.width % 6 === 0 && sheet.height % 4 === 0);
      assert.equal((sheet.width / 6) * 9, (sheet.height / 4) * 10);
    }
    assert.ok((await meta('filamentos/vistas/' + key)).hasAlpha);
  }
});

const monochrome = withPaths({
  sections: [{ id: 'bn', name: 'Blanco y negro' }],
  pieces: [
    ['gato-de-schrodinger', 'Gato de Schrödinger'],
    ['taza-flotante', 'Taza flotante'],
    ['jarron-de-tulipanes', 'Jarrón de tulipanes'],
    ['banca-de-corazones-con-farol', 'Banca de corazones con farol'],
    ['gatos-yin-yang', 'Gatos Yin Yang'],
    ['astronauta-enamorado', 'Astronauta enamorado'],
    ['historias-que-vuelan', 'Historias que vuelan'],
    ['dragones-del-equilibrio', 'Dragones del equilibrio'],
    ['melodia-infinita', 'Melodía infinita'],
    ['fantasmita-lector', 'Fantasmita lector'],
    ['cubo-imposible', 'Cubo imposible'],
    ['ajedrez-de-sobremesa', 'Ajedrez de sobremesa'],
  ].map(([key, title]) => ({
    id: key, title, section_id: 'bn', model: 'giro/' + key,
    images: ['', '-perfil', '-reverso', '-detalle'].map(tag => '/media/' + key + tag + '.webp'),
  })),
});

test('Blanco y negro tiene una portada adaptable y doce fichas rastreables por separado', () => {
  const [collection] = monochrome.sections;
  const home = load(homeWithLinks(html, monochrome));
  const card = home('#collection-wall a[data-art="blanco-y-negro"]');
  assert.equal(card.attr('href'), '/blanco-y-negro/');
  assert.equal(card.find('.poster-count').text(), '12 piezas');
  assert.equal(card.find('picture source').attr('srcset'), '/colecciones/blanco-y-negro-panorama.webp');
  assert.equal(card.find('img').attr('src'), '/colecciones/blanco-y-negro.webp');
  const onlyCat = load(homeWithLinks(html, { ...monochrome, pieces: monochrome.pieces.slice(0, 1) }));
  assert.equal(onlyCat('#collection-wall picture').length, 0);
  assert.equal(onlyCat('.poster-credit').text(), 'Gato de Schrödinger');
  const list = load(catalogPage(html, monochrome, collection));
  const map = load(sitemap(monochrome), { xmlMode: true });
  const urls = map('loc').toArray().map(el => map(el).text());
  const base = 'https://capaco3d.com/blanco-y-negro/';
  assert.equal(list('link[rel=canonical]').attr('href'), base);
  assert.ok(urls.includes(base));
  assert.equal(list('.piece-tile').length, 12);
  for (const item of monochrome.pieces) {
    const path = '/blanco-y-negro/' + item.id + '/';
    const page = load(catalogPage(html, monochrome, collection, item));
    assert.equal(list('.piece-tile[href="' + path + '"]').length, 1);
    assert.equal(page('link[rel=canonical]').attr('href'), 'https://capaco3d.com' + path);
    assert.doesNotMatch(page('meta[name=robots]').attr('content') || '', /noindex/);
    assert.equal(urls.filter(url => url === 'https://capaco3d.com' + path).length, 1);
  }
});

test('Los diseños bicolor tienen 24 ángulos en cada acabado y cuatro fotos de estudio', async () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  const meta = file => sharp(readFileSync(new URL('../public' + file, import.meta.url))).metadata();
  for (const item of monochrome.pieces) {
    const style = styles[item.id];
    assert.ok(style.defaultDesign && style.studio && style.monochrome && style.detailView);
    assert.deepEqual(style.inks.map(ink => ink[1]), ['#18191F', '#FFFDF6']);
    for (const folder of ['disenos', 'filamentos', 'giros']) {
      const image = await meta('/' + folder + '/' + item.id + '.webp');
      assert.ok(image.hasAlpha && image.width % 6 === 0 && image.height % 4 === 0);
      assert.equal((image.width / 6) * 9, (image.height / 4) * 10);
    }
    const main = await meta('/disenos/' + item.id + '.webp');
    const detail = await meta('/disenos/detalle/' + item.id + '.webp');
    assert.deepEqual([detail.width, detail.height], [main.width, main.height]);
    assert.ok((await meta('/filamentos/vistas/' + item.id + '.webp')).hasAlpha);
    for (const photo of item.images) {
      const view = await meta(photo);
      const mask = await meta(photo.replace('/media/', '/filamentos/fotos/'));
      assert.ok(mask.hasAlpha);
      assert.equal(view.width * mask.height, view.height * mask.width);
    }
  }
});

test('Las cinco piezas de Hogar comparten portada, paleta y precio entre ficha y colección', async () => {
  const sample = withPaths({
    sections: [{ id: 'h', name: 'Hogar, decoración y plantas' }],
    pieces: ['manos-portada', 'cuenco', 'arbol-portada', 'cuenco-gato', 'repisa-organizadora'].map(key => ({
      id: key, title: key, section_id: 'h', images: ['/media/' + key + '.webp'],
      model: key.endsWith('-portada') ? null : key === 'cuenco' ? key : 'giro/' + key,
    })),
  });
  const [section] = sample.sections;
  const list = load(catalogPage(html, sample, section));
  for (const [i, piece] of sample.pieces.entries()) {
    const page = load(catalogPage(html, sample, section, piece));
    const design = designFor(piece);
    const path = '/media/' + piece.id + '-diseno.webp';
    const cover = await sharp(readFileSync(new URL('../public' + path, import.meta.url))).metadata();
    const tile = list('#piece-strip .piece-tile').eq(i);
    assert.equal(page('#stage-image').attr('src'), path);
    assert.equal(tile.find('img').attr('src'), path);
    assert.equal(tile.find('small').text(), page('#figure-price .price-amount').text());
    assert.equal(page('#finish-name').text(), design.name);
    assert.equal(new Set(design.inks.map(([, hex]) => hex)).size, 4);
    const message = new URL(page('#figure-order').attr('href')).searchParams.get('text');
    for (const [ink, , zone] of design.inks) assert.ok(message.includes(ink + ' (' + zone + ')'));
    if (!piece.model) {
      assert.equal(design.photo, 'studio');
      assert.match(page('#stage-image').attr('alt'), /simulación/i);
      assert.ok(cover.width === cover.height && cover.width >= 1000);
    }
  }
});

test('La repisa y los dos cuencos abren en el ángulo de portada y el gato tiene un segundo giro', async () => {
  const image = file => sharp(readFileSync(new URL('../public/' + file + '.webp', import.meta.url)));
  // Compare at the exact size of one frame, without differing WebP resize paths.
  const preview = photo => photo.flatten({ background: '#eae4d8' }).raw().toBuffer();
  for (const key of ['repisa-organizadora', 'cuenco-gato', 'cuenco']) {
    const model = key === 'cuenco' ? key : 'giro/' + key;
    const grid = image('disenos/' + key);
    const cover = image('media/' + key + '-diseno');
    const { width, height } = await cover.metadata();
    const sheet = await grid.metadata();
    assert.ok(sheet.hasAlpha && width >= 800);
    assert.deepEqual([sheet.width, sheet.height], [width * 6, height * 4]);
    const frame = openingFrame(model);
    const first = await preview(grid.extract({ left: (frame % 6) * width, top: Math.floor(frame / 6) * height, width, height }));
    const thumbnail = await preview(cover);
    const error = first.reduce((sum, channel, i) => sum + Math.abs(channel - thumbnail[i]), 0);
    assert.ok(error / first.length < 1, 'La portada coincide con la primera vista de ' + key);
    if (key === 'cuenco-gato') {
      assert.equal(designFor({ model }).detailLabel, 'Ver interior');
      const detail = await image('disenos/detalle/' + key).metadata();
      assert.deepEqual([detail.width, detail.height, detail.hasAlpha], [sheet.width, sheet.height, true]);
    }
  }
});

test('Nácar publica el acabado pintado y conserva la opción en blanco al pasar por caja', async () => {
  const key = 'nacar-reina-biomecanica';
  const { sections: [s], pieces: [p] } = withPaths({
    sections: [{ id: 'p', name: 'Personajes' }],
    pieces: [{
      section_id: 'p', id: 'nacar', title: 'Nácar · Reina biomecánica', model: 'giro/' + key,
      images: ['/media/' + key + '-blanco.webp', '/media/' + key + '-frente.webp'],
    }],
  });
  const page = load(catalogPage(html, { sections: [s], pieces: [p] }, s, p));
  const url = 'https://capaco3d.com/personajes/' + key + '/';
  const product = JSON.parse(page('script[type="application/ld+json"]').text())['@graph']
    .find(entry => entry['@type'] === 'Product');
  assert.equal(page('link[rel=canonical]').attr('href'), url);
  assert.equal(page('#figure-price .price-amount').text(), '$901.000 COP');
  assert.equal(page('#figure-price .price-size').text(), '26,5 × 24,6 × 44,2 cm');
  assert.equal(page('#single-color').text(), 'En blanco');
  assert.equal(page('#piece-design').attr('aria-pressed'), 'true');
  assert.match(page('#figure-note').text(), /Pintada a mano/);
  assert.equal(product.offers.price, 901000);
  assert.equal(product.offers.url, url);
  assert.match(page('meta[property="og:image"]').attr('content'), /nacar-reina-biomecanica-diseno\.webp$/);
  const { resolveItem } = await import('../src/purchase.js');
  assert.equal(resolveItem(p, 'design').quote.unitPrice, 901000);
  assert.equal(resolveItem(p, 'single', 'Blanco').quote.unitPrice, 461000);
  assert.equal(resolveItem(p, 'single', 'Negro'), null);
  assert.equal(resolveItem(p, 'digital'), null);
  for (const folder of ['giros', 'filamentos']) {
    const file = new URL('../public/' + folder + '/' + key + '.webp', import.meta.url);
    const { width, height, hasAlpha } = await sharp(readFileSync(file)).metadata();
    assert.deepEqual([width, height, hasAlpha], [560 * 6, 560 * 4, true]);
  }
});

test('Áurea publica el acabado pintado y conserva la opción en blanco al pasar por caja', async () => {
  const key = 'aurea-angel-biomecanico';
  const { sections: [s], pieces: [p] } = withPaths({
    sections: [{ id: 'p', name: 'Personajes' }],
    pieces: [{
      section_id: 'p', id: 'aurea', title: 'Áurea · Ángel biomecánico', model: 'giro/' + key,
      images: ['/media/' + key + '-blanco.webp', '/media/' + key + '-frente.webp'],
    }],
  });
  const page = load(catalogPage(html, { sections: [s], pieces: [p] }, s, p));
  const url = 'https://capaco3d.com/personajes/' + key + '/';
  const product = JSON.parse(page('script[type="application/ld+json"]').text())['@graph']
    .find(entry => entry['@type'] === 'Product');
  assert.equal(page('link[rel=canonical]').attr('href'), url);
  assert.equal(page('#figure-price .price-amount').text(), '$783.000 COP');
  assert.equal(page('#figure-price .price-size').text(), '24,7 × 24,6 × 42,5 cm');
  assert.equal(page('#single-color').text(), 'En blanco');
  assert.equal(page('#piece-design').attr('aria-pressed'), 'true');
  assert.match(page('#figure-note').text(), /Pintura a mano/);
  assert.equal(product.offers.price, 783000);
  assert.equal(product.offers.url, url);
  assert.match(page('meta[property="og:image"]').attr('content'), /aurea-angel-biomecanico-diseno\.webp$/);
  const { resolveItem } = await import('../src/purchase.js');
  assert.equal(resolveItem(p, 'design').quote.unitPrice, 783000);
  assert.equal(resolveItem(p, 'single', 'Blanco').quote.unitPrice, 402000);
  assert.equal(resolveItem(p, 'single', 'Negro'), null);
  assert.equal(resolveItem(p, 'digital'), null);
  for (const folder of ['giros', 'filamentos']) {
    const file = new URL('../public/' + folder + '/' + key + '.webp', import.meta.url);
    const { width, height, hasAlpha } = await sharp(readFileSync(file)).metadata();
    assert.deepEqual([width, height, hasAlpha], [560 * 6, 560 * 4, true]);
  }
});

test('El Ángel del ocaso conserva las dos fotos de estudio y los giros de 24 ángulos', async () => {
  const key = 'angel-del-ocaso';
  const info = src => sharp(readFileSync(new URL('../public/' + src + '.webp', import.meta.url))).metadata();
  const [color, white, rotation, detail, blank, shade] = await Promise.all([
    'media/' + key + '-diseno', 'media/' + key + '-blanco', 'disenos/' + key,
    'disenos/detalle/' + key, 'giros/' + key, 'filamentos/' + key,
  ].map(info));
  for (const photo of [color, white]) {
    assert.equal(photo.width, photo.height);
    assert.ok(photo.width >= 1200);
  }
  for (const sheet of [rotation, detail, blank, shade]) {
    const width = sheet === blank || sheet === shade ? 500 : 800;
    assert.deepEqual([sheet.width, sheet.height, sheet.hasAlpha], [width * 6, width * .92 * 4, true]);
  }
});

test('La portada y el giro de la Niña de las flores conservan los colores de cada relieve', async () => {
  const key = 'maceta-nina-floral';
  const model = 'giro/' + key;
  const { inks } = designFor({ model });
  assert.deepEqual(inks[2], ['Rosa silvestre', '#EB6D99', 'Pétalos y labios']);
  const image = file => sharp(readFileSync(new URL('../public/' + file + '.webp', import.meta.url)));
  const sheet = image('disenos/' + key);
  const cover = image('media/' + key + '-diseno');
  const { width, height } = await cover.metadata();
  const grid = await sheet.metadata();
  assert.deepEqual([grid.width, grid.height], [width * 6, height * 4]);
  const frame = openingFrame(model);
  const front = sheet.extract({ left: (frame % 6) * width, top: Math.floor(frame / 6) * height, width, height });
  for (const view of [front, cover]) {
    // Sample well inside each surface. Ratios allow for shading and WebP compression.
    const pixels = await view.resize(800, 736).ensureAlpha().raw().toBuffer();
    const rgb = (x, y) => pixels.subarray(4 * (800 * y + x), 4 * (800 * y + x) + 3);
    for (const [x, y] of [[441, 202], [401, 414], [401, 426]]) {
      const [r, g, b] = rgb(x, y);
      assert.ok(r > b && b > g + 20, 'Pétalo y ambos labios rosados');
    }
    for (const [x, y] of [[284, 266], [199, 355], [226, 405]]) {
      const [r, g] = rgb(x, y);
      assert.ok(g < r * 0.72, 'Flequillo y pelo junto a la oreja');
    }
    for (const [x, y] of [[215, 355], [431, 536]]) {
      const [r, g, b] = rgb(x, y);
      assert.ok(g > r * 0.76 && b > r * 0.55, 'Oreja y cuello en tono de piel');
    }
    const [r, g, b] = rgb(432, 586);
    assert.ok(g > r * 0.66 && b < r * 0.34, 'Vestido junto al antebrazo');
  }
});

test('Los personajes a todo color conservan sus precios y las dos cámaras en cada resolución', async () => {
  const meta = path => sharp(readFileSync(new URL('../public/' + path + '.webp', import.meta.url))).metadata();
  for (const key of ['frieren', 'gato-mago', 'arquera-elfa', 'calavera-con-audifonos', 'figura-anime', 'goku-namek', 'vecna', 'aurea-angel-biomecanico', 'nacar-reina-biomecanica']) {
    const piece = { model: (key === 'figura-anime' ? 'coleccion/' : 'giro/') + key, title: key };
    const design = designFor(piece);
    assert.ok(isTurntable(piece.model, design));
    const quote = quoteFor(piece, initialFinish(design, piece));
    assert.ok(design.detailView && design.mobileSheet);
    assert.ok(new Set(design.inks.map(([, hex]) => hex)).size >= 8);
    assert.equal(quote.variant, 'design');
    assert.equal(quote.unitPrice, prices[key].design);
    assert.equal(quoteFor(piece, white()).unitPrice, prices[key].single);
    assert.equal(quoteFor(piece, { mix: true, slots: [1, 3] }).unitPrice, null);
    const message = new URL(quote.href).searchParams.get('text');
    assert.doesNotMatch(message, /filamentos/i);
    for (const [name, , part] of design.inks) assert.ok(message.includes(name + ' (' + part + ')'));
    const cover = await meta('media/' + key + '-diseno');
    assert.ok(cover.hasAlpha && cover.width === cover.height && cover.width >= 1200);
    let previous = cover.width;
    for (const suffix of ['', '-movil']) {
      const main = await meta('disenos/' + key + suffix);
      const close = await meta('disenos/detalle/' + key + suffix);
      assert.deepEqual([close.width, close.height], [main.width, main.height]);
      assert.ok(main.hasAlpha && close.hasAlpha);
      const size = main.width / 6;
      assert.ok(Number.isInteger(size) && size === main.height / 4);
      assert.ok(size >= 700 && size < previous);
      previous = size;
    }
  }
});

test('Paimon conserva el modelo de filamentos al alternar con las vistas de estudio', () => {
  const model = 'coleccion/figura-anime';
  const design = designFor({ model });
  assert.equal(isTurntable(model), false);
  assert.equal(viewLabel(model), 'Girar modelo en 3D');
  assert.equal(filamentSheet(model), 'nativos/' + model);
  assert.equal(viewLabel(model, design), 'Girar en 360°');
  assert.equal(design.inks.length, 10);
  assert.equal(design.paintedMesh, undefined);
  const native = 'coleccion/esfera-navidena';
  assert.equal(isTurntable(native, designFor({ model: native })), false);
});

test('La portada y el primer ángulo de estudio coinciden en móvil y escritorio', async () => {
  const image = path => sharp(readFileSync(new URL('../public/' + path + '.webp', import.meta.url)));
  const preview = photo => photo.resize(240).flatten({ background: '#182636' }).raw().toBuffer();
  for (const key of ['figura-anime', 'goku-namek', 'vecna']) {
    const cover = await preview(image('media/' + key + '-diseno'));
    for (const suffix of ['', '-movil']) {
      const sheet = image('disenos/' + key + suffix);
      const side = (await sheet.metadata()).width / 6;
      const first = await preview(sheet.extract({ left: 0, top: 0, width: side, height: side }));
      const error = first.reduce((sum, value, i) => sum + Math.abs(value - cover[i]), 0);
      assert.ok(error / first.length < 3, key + suffix + ' en portada y al empezar el giro');
    }
  }
});

test('El cuero y los dos bordes dorados de las botas de Frieren empiezan debajo de cada media', async () => {
  const cover = new URL('../public/media/frieren-diseno.webp', import.meta.url);
  const rgb = await sharp(readFileSync(cover)).resize(600).removeAlpha().raw().toBuffer();
  // Cada caña tiene una inclinación distinta. Recorrer el centro de ambas de arriba hacia abajo.
  for (const [x, top] of [[201, 459], [272, 463]]) {
    const at = y => rgb.subarray((y * 600 + x) * 3, (y * 600 + x) * 3 + 3);
    for (const y of [top - 20, top - 9]) {
      const [red, green, blue] = at(y);
      assert.ok(red < 70 && green < red && blue > green && blue > red * .8, 'Media ciruela antes del puño');
    }
    for (const y of [top, top + 16]) {
      const [red, green, blue] = at(y);
      assert.ok(red > 145 && green > 82 && green > blue * 1.3, 'Ribete dorado');
    }
    for (const y of [top + 9, top + 26]) {
      const [red, green, blue] = at(y);
      assert.ok(red > green * 1.4 && red > blue * 1.6, 'Cuero marrón');
    }
  }
});

test('Cada figura de estudio tiene cuatro vistas con un mapa de filamento por imagen', () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  for (const slug of ['kratos', 'link-hyrule', 'jefe-maestro', 'sonic-clasico', 'mario-clasico', 'kirby']) {
    const style = styles[slug];
    assert.ok(style.studio || style.painted);
    assert.ok(style.defaultDesign && style.inks.length <= (slug === 'mario-clasico' ? 5 : 4));
    for (const suffix of ['', '-perfil', '-reverso', '-detalle']) {
      for (const folder of ['media', 'filamentos/fotos']) {
        const file = new URL('../public/' + folder + '/' + slug + suffix + '.webp', import.meta.url);
        assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP', file.href);
      }
    }
  }
});

test('Las variantes de Tripo incluyen la paleta prevista y recursos para los tres modos del visor', () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  for (const slug of ['link-bosque', 'kratos-guerrero', 'mario-aventura', 'link-accion', 'kratos-mini', 'link-hyrule']) {
    const design = styles[slug];
    assert.equal(design.defaultDesign, true);
    assert.equal(new Set(design.inks.map(ink => ink[1])).size, slug === 'mario-aventura' ? 5 : 4);
    for (const folder of ['disenos', 'giros', 'filamentos', 'filamentos/vistas', 'media']) {
      const file = new URL('../public/' + folder + '/' + slug + '.webp', import.meta.url);
      assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP', file.href);
    }
  }
});

test('Ambos Kratos, los tres Link y Sonic tienen referencias pintadas, giros y fotos de detalle', async () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  const image = path => sharp(readFileSync(new URL('../public/' + path + '.webp', import.meta.url)));
  const $ = render(section);
  assert.equal($('#design-choice, #filament-view, #painted-view').length, 0);
  for (const id of ['link-bosque', 'kratos-guerrero', 'link-accion', 'kratos-mini', 'sonic-clasico', 'link-hyrule']) {
    assert.ok(!styles[id].studio);
    assert.ok(styles[id].painted.zoom > 1);
    assert.equal(styles[id].inks.length, 4);
    const paths = ['disenos/pintados/' + id, 'disenos/pintados/' + id + '-movil', 'disenos/' + id];
    const sheets = await Promise.all(paths.map(path => image(path).metadata()));
    const [desktop, mobile] = sheets;
    assert.ok(desktop.width > mobile.width && mobile.height >= 4 * 720);
    for (const sheet of sheets) {
      assert.equal(sheet.format, 'webp');
      assert.ok(sheet.hasAlpha);
      assert.equal(sheet.width % 6, 0);
      assert.equal(sheet.height % 4, 0);
      assert.equal(sheet.width * desktop.height, desktop.width * sheet.height);
    }
    for (const angle of ['', '-detalle', '-perfil', '-reverso']) {
      const photo = await image('media/' + id + angle).metadata();
      assert.ok(photo.width >= 1200 && photo.height >= 900);
    }
  }
});
