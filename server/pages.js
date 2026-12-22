import { load } from 'cheerio/slim';
import { imageUrl } from '../src/catalog-data.js';
import { piecePath, sectionPath } from '../src/catalog-paths.js';
import { colorLabel, designFor, designLabel, initialFinish, quoteFor } from '../src/finishes.js';
import { fileFor, fileOffer } from '../src/purchase.js';
import { collectionPanorama, portraitOf, portraitUrl } from '../src/portraits.js';
import { icon } from '../src/icons.js';

const site = 'https://capaco3d.com';
const absolute = path => new URL(path, site).href;
const images = piece => piece.images.map(imageUrl).filter(Boolean).map(absolute);
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const inCollection = (data, section) => data.pieces.filter(p => p.section_id === section.id);

const collections = {
  'blanco-y-negro': ['Esculturas en blanco y negro impresas en 3D', 'Un gato que se sostiene sobre la cola, una taza en el aire, un ramo de tulipanes y tres corazones bajo un farol. Gira cada pieza y cotízala por separado.'],
  videojuegos: ['Figuras de videojuegos y soportes para controles en 3D', 'Gira las figuras de Kratos, Mario y Link con Navi para ver sus detalles. Descubre los acabados pintados a mano o elige una carcasa o un soporte para tu control. Imprimimos en Bogotá y enviamos a toda Colombia.'],
  ingenieria: ['Impresión 3D para ingeniería en Bogotá', 'Cotiza soportes para motores, organizadores de taller y piezas a medida. Envíanos una foto o un croquis con las medidas y los puntos de fijación.'],
  dragones: ['Dragones impresos en 3D', 'Desde el Dragón de cristal hasta una cría que sale del cascarón. Gira cada figura, prueba los colores y cotiza tu dragón a medida.'],
  'hogar-decoracion-y-plantas': ['Macetas y decoración impresas en 3D', 'Busca una maceta para tu planta favorita, un jarrón o un organizador para tu escritorio. Elige el color que mejor combine con tu espacio.'],
  joyas: ['Joyeros y soportes para anillos en 3D', 'Guarda anillos en una lata de sardinas o cuelga tus cadenas de un árbol en miniatura. Explora joyeros, bandejas y organizadores para regalar.'],
  futbol: ['Escudos de fútbol impresos en 3D', 'Elige el escudo de tu equipo para tu escritorio o para regalar a otro hincha. Revisa los colores y el relieve de cada diseño en el visor.'],
  personajes: ['Figuras de personajes en 3D', 'Encuentra personajes de anime y videojuegos, criaturas fantásticas y figuras de colección. Gira cada modelo y elige el acabado para tu figura.'],
  navidad: ['Adornos de Navidad impresos en 3D', 'Descubre esferas, figuras y adornos navideños para el árbol, la mesa o un regalo personalizado. Elige los colores de tu decoración.'],
  halloween: ['Figuras de Halloween en 3D', 'Explora la calavera y la bruja del gran sombrero desde todos los ángulos. Prueba colores para tu decoración de Halloween.'],
};

export function sitemap(data) {
  const urls = ['/', '/cotizar/'];
  for (const section of data.sections) {
    const pieces = inCollection(data, section);
    if (pieces.length) urls.push(sectionPath(section), ...pieces.map(p => piecePath(section, p)));
  }
  // Routes consist only of ASCII slugs. Never use the incoming Host header.
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(path => '  <url><loc>' + absolute(path) + '</loc></url>').join('\n') + '\n</urlset>\n';
}

// The homepage stays static. The browser refreshes its cards from the live catalog.
export function homeWithLinks(html, data) {
  const $ = load(html);
  $('#catalog-status').empty();
  const wall = $('#collection-wall').empty();
  for (const section of data.sections) {
    const pieces = inCollection(data, section);
    const cover = pieces.find(portraitOf) || pieces[0];
    if (!cover) continue;
    const art = portraitOf(cover);
    const card = $('<a class="collection-poster"></a>')
      .attr('href', sectionPath(section)).attr('data-art', art || 'photo');
    const panorama = collectionPanorama(art, pieces);
    const image = $('<img class="poster-art" alt="" loading="lazy">')
      .attr('src', art ? portraitUrl(art) : imageUrl(cover.images[0]));
    if (panorama) {
      const source = $('<source>').attr('media', panorama.media).attr('srcset', panorama.src);
      card.append($('<picture></picture>').append(source, image));
    } else card.append(image);
    const top = $('<div class="poster-top"><span class="poster-count"></span><span class="poster-arrow" data-icon="upRight"></span></div>');
    top.find('.poster-count').text(pieces.length + (pieces.length === 1 ? ' pieza' : ' piezas'));
    const caption = $('<div class="poster-caption"></div>')
      .append($('<h3></h3>').text(section.name), $('<span class="poster-credit"></span>').text(panorama?.caption || cover.title));
    wall.append(card.append(top, caption));
  }
  $('[data-icon]').each((_, el) => $(el).html(icon($(el).attr('data-icon'))));
  return $.html();
}

function metadata($, section, pieces, piece, title, description) {
  const path = piece ? piecePath(section, piece) : sectionPath(section);
  const url = absolute(path);
  const cover = piece || pieces[0];
  const photos = cover ? images(cover) : [];
  const pageTitle = title + ' | Capa a Capa 3D';
  $('title').text(pageTitle);
  $('link[rel=canonical]').attr('href', url);
  $('meta[name=description],meta[property="og:description"]').attr('content', description);
  $('meta[property="og:url"]').attr('content', url);
  $('meta[property="og:title"]').attr('content', pageTitle);
  if (photos.length) {
    $('meta[property="og:image"]').attr('content', photos[0]);
    $('meta[property="og:image:alt"]').attr('content', cover.title);
  }
  if (!pieces.length) $('meta[name=robots]').attr('content', 'noindex, follow');
  const crumbs = [['Inicio', '/'], [section.name, sectionPath(section)]];
  if (piece) crumbs.push([piece.title, path]);
  // These are made to order. The workshop quotes size and finish individually.
  const main = piece ? {
    '@type': 'Service', name: 'Impresión 3D de ' + piece.title, url,
    category: section.name, description, image: photos,
    serviceType: 'Impresión 3D por encargo',
    serviceOutput: { '@type': 'Thing', name: piece.title, identifier: piece.id, image: photos },
    areaServed: { '@type': 'Country', name: 'Colombia' },
    provider: { '@id': site + '/#taller' },
  } : {
    '@type': 'CollectionPage', name: title, url, inLanguage: 'es-CO', description,
    mainEntity: { '@type': 'ItemList', numberOfItems: pieces.length,
      itemListElement: pieces.map((p, i) => ({
        '@type': 'ListItem', position: i + 1, name: p.title, url: absolute(piecePath(section, p)),
      })),
    },
  };
  const graph = [
    main,
    { '@type': 'OnlineStore', '@id': site + '/#taller', name: 'Capa a Capa 3D', url: site + '/' },
    { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, link], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: absolute(link),
    })) },
  ];
  $('script[type="application/ld+json"]').text(json({ '@context': 'https://schema.org', '@graph': graph }));
}

export function catalogPage(html, data, section, piece) {
  const pieces = inCollection(data, section);
  const [name, lead] = Object.hasOwn(collections, section.slug) ? collections[section.slug] : [
    section.name + ' en 3D', 'Explora la colección y cotiza tu pieza en línea. Imprimimos en Bogotá y enviamos a toda Colombia.',
  ];
  const $ = load(html);
  const title = piece ? piece.title + ' en 3D' : name;
  const summary = piece ? [piece.description, 'Cotiza tu impresión 3D en Bogotá con envíos a toda Colombia.'].filter(Boolean).join(' ') : lead;
  metadata($, section, pieces, piece, title, summary);
  $('link[rel=preload], .hero').remove();
  $('a[href="#inicio"]').attr('href', '/');
  $('header a[href="#catalogo"]').attr('href', '/#catalogo');
  $('#catalogo').attr('data-section-id', section.id);
  $('#gallery-context, #collection-wall').empty().attr('hidden', '');
  $('#catalog-status').empty();
  const trail = $('<nav class="catalog-trail" aria-label="Ruta del catálogo"><a id="back-collections" class="gallery-back" href="/#catalogo"><span data-icon="left"></span>Colecciones</a></nav>');
  if (piece) {
    $('#catalogo').attr('data-piece-id', piece.id);
    trail.append('<span aria-hidden="true">/</span>', $('<a></a>').attr('href', sectionPath(section)).text(section.name));
  } else {
    $('#catalog-title').replaceWith('<h1 id="catalog-title" tabindex="-1"></h1>');
    $('.gallery-header').after($('<p class="collection-description"></p>').text(lead));
  }
  $('#back-collections').replaceWith(trail);
  trail.find('[data-icon]').html(icon('left'));
  $('#catalog-title').text(section.name).append('<span>.</span>');

  // Real content and navigable links are available even before the 3D viewer loads.
  const current = piece || pieces[0];
  if (current) {
    $('#exhibit').removeAttr('hidden');
    $('#stage-image').attr('src', imageUrl(current.images[0])).attr('alt', current.title);
    if (piece) $('#feature-title').replaceWith($('<h1 id="feature-title" aria-live="polite"></h1>').text(piece.title));
    else $('#feature-title').append($('<a class="piece-permalink"></a>').attr('href', piecePath(section, current)).text(current.title));
    $('#feature-description').text(current.description || '');
    if (section.slug === 'ingenieria') $('.drawing-quote').removeAttr('hidden');
    const design = designFor(current);
    const finish = initialFinish(design, current);
    const quote = quoteFor(current, finish);
    $('#figure-price .price-amount').text(quote.amount);
    $('#figure-price .price-size').text(quote.size);
    $('#figure-price .price-note').text(quote.note);
    $('#figure-order').attr('href', quote.href);
    const file = fileFor(current);
    if (file) {
      const offer = $('#figure-file').removeAttr('hidden').attr('href', file.url);
      const { info, price } = fileOffer(file);
      offer.find('small').text(info);
      offer.find('b').text(price);
    }
    $('#single-color').attr('aria-pressed', String(!finish.design));
    $('#mix-colors').attr('aria-pressed', 'false');
    if (design) $('#piece-design').removeAttr('hidden').text(designLabel(design))
      .attr('aria-pressed', String(Boolean(finish.design)));
    $('#finish-name').text(finish.design?.name || colorLabel(finish));
    $('#index-count').text(String(pieces.length));
    for (const p of pieces) {
      const tile = $('<a class="piece-tile"></a>').attr('href', piecePath(section, p));
      tile.append($('<img loading="lazy" alt="">').attr('src', imageUrl(p.images[0])), $('<span></span>').text(p.title));
      $('#piece-strip').append(tile);
    }
  } else $('#catalog-status').text('Aún no hay piezas en esta colección.');
  // Reuse the same public snapshot for search and viewer so they agree with this response.
  $('body').append($('<script type="application/json" id="catalog-data"></script>').text(json(data)));
  return $.html();
}
