import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio/slim';
import sharp from 'sharp';
import { withPaths, piecePath, sectionPath } from '../src/catalog-paths.js';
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
  assert.equal(matchPath('/media/dragon.webp'), null);
  assert.equal(matchPath(piecePath(section, two)).piece, two.slug);
});

test('El mapa solo enlaza direcciones públicas y colecciones con piezas', () => {
  const xml = load(sitemap(data), { xmlMode: true });
  const pages = xml('loc').toArray().map(el => new URL(xml(el).text()).pathname);
  assert.deepEqual(pages, ['/', '/cotizar/', '/dragones/', piecePath(section, one), piecePath(section, two)]);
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
    assert.equal(page('.drawing-quote[href="/cotizar/"]').length, i);
    assert.ok(urls.includes(url));
    assert.ok(urls.includes('https://capaco3d.com' + sectionPath(s)));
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

test('Cada figura de estudio tiene cuatro vistas con un mapa de filamento por imagen', () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  for (const slug of ['kratos', 'link-hyrule', 'jefe-maestro', 'sonic-clasico', 'mario-clasico', 'kirby']) {
    const style = styles[slug];
    assert.ok(style.studio || style.painted);
    assert.ok(style.defaultDesign && style.inks.length <= 4);
    for (const suffix of ['', '-perfil', '-reverso', '-detalle']) {
      for (const folder of ['media', 'filamentos/fotos']) {
        const file = new URL('../public/' + folder + '/' + slug + suffix + '.webp', import.meta.url);
        assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP', file.href);
      }
    }
  }
});

test('Las variantes de Tripo incluyen cuatro colores y recursos para los tres modos del visor', () => {
  const styles = JSON.parse(readFileSync(new URL('../src/piece-designs.json', import.meta.url), 'utf8'));
  for (const slug of ['link-bosque', 'kratos-guerrero', 'mario-aventura', 'link-accion', 'kratos-mini', 'link-hyrule']) {
    const design = styles[slug];
    assert.equal(design.defaultDesign, true);
    assert.equal(new Set(design.inks.map(ink => ink[1])).size, 4);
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
  assert.equal($('#design-choice[hidden] button').length, 2);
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
