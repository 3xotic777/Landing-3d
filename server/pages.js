import { setFor, setSection, isSetList } from '../src/sets.js';
import { relatedFigures, setChooser, setInventory, setPrices } from '../src/set-catalog.js';
import { load } from 'cheerio/slim';
import { imageUrl } from '../src/catalog-data.js';
import { piecePath, sectionPath } from '../src/catalog-paths.js';
import { colorLabel, designFor, designLabel, initialFinish, pieceKey, quoteFor } from '../src/finishes.js';
import { fileFor, fileOffer } from '../src/purchase.js';
import { collectionCopy, sectionName } from '../src/collections.js';
import { alternateSale, assemblyGuide, coverImage, imageAlt, initialQuote, sectionPoster, saleInfo, sizeInquiry, tileInfo } from '../src/catalog-media.js';
import { selectionFields, workshopPolicy } from '../src/product-offer.js';
import { reviewFields, reviewRows, reviewSummary } from '../src/review-data.js';
import productCopy from './product-copy.json' with { type: 'json' };
import { icon } from '../src/icons.js';
import { isNameTag } from '../src/name-tag.js';

const site = 'https://capaco3d.com';
const absolute = path => new URL(path, site).href;
const images = piece => [...new Set([coverImage(piece), ...piece.images.map(imageUrl)].filter(Boolean).map(absolute))];
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const inCollection = (data, section) => data.pieces.filter(p => p.section_id === section.id);

function pieceCopy(piece, quote) {
  if (isNameTag(piece)) return {
    title: 'Llavero con nombre personalizado en 3D',
    description: 'Escribe tu nombre, elige el tipo de letra y combina dos colores. Mira cómo queda tu llavero en relieve antes de pedirlo. Envíos a toda Colombia.',
  };
  if (piece.sectionSlug === 'llaveritos') return {
    title: 'Llavero 3D · ' + piece.title + ' | Modo Siesta',
    description: piece.description + ' Elige un llavero fijo o articulado, en blanco o a color. Combina varios en un solo envío.',
  };
  const record = productCopy[pieceKey(piece)];
  const file = fileFor(piece);
  // Changes to a product name in the shop must take effect without a rebuild.
  if (!record || record.name !== piece.title) {
    const text = piece.description?.split(/(?<=[.!?])\s+/)[0];
    return { title: piece.title + ' en 3D', description: [text, quote.unitPrice
      ? 'Pide tu pieza impresa con envíos a toda Colombia.'
      : 'Cotiza tu impresión 3D en Colombia.'].filter(Boolean).join(' ') };
  }
  const { title, summary } = record;
  if (!quote.unitPrice || (file && piece.sectionSlug === 'blanco-y-negro')) return { title, description: summary };
  const ending = file ? 'Pide la pieza impresa o descarga el modelo 3D.' : 'Envío gratis en Bogotá.';
  const description = [summary, ending].join(' ');
  return { title, description };
}

// Only record verified changes to the product pages. Deploys do not change these dates.
const lastModified = new Map([
  ['/colecciones/', '2027-01-02'],
  ['/colecciones/alien-vs-predator/', '2027-01-02'],
  ['/personajes/', '2027-01-02'],
  ['/personajes/xenomorfo/', '2027-01-02'],
  ['/personajes/predator/', '2027-01-02'],
  ['/videojuegos/', '2027-01-02'],
  ['/videojuegos/2b-nier-automata/', '2027-01-02'],
  ['/personajes/aurea-angel-biomecanico/', '2026-12-30'],
  ['/personajes/nacar-reina-biomecanica/', '2026-12-30'],
]);

export function sitemap(data) {
  const entries = [];
  const add = (path, sources = []) => {
    // Only our own public media is verified on this Search Console property.
    const photos = [...new Set(sources)].filter(src => src?.startsWith('/media/') || src?.startsWith('/colecciones/'));
    const tags = photos.map(src => '<image:image><image:loc>' + absolute(src) + '</image:loc></image:image>').join('');
    const date = lastModified.get(path);
    const modified = date ? '<lastmod>' + date + '</lastmod>' : '';
    entries.push('  <url><loc>' + absolute(path) + '</loc>' + modified + tags + '</url>');
  };
  add('/');
  add('/cotizar/');
  add('/devoluciones/');
  for (const section of data.sections) {
    const pieces = inCollection(data, section);
    if (!pieces.length) continue;
    add(sectionPath(section), pieces.map(p => coverImage(p)).slice(0, 1000));
    for (const p of pieces) add(piecePath(section, p), [coverImage(p), ...p.images.map(imageUrl)]);
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + entries.join('\n') + '\n</urlset>\n';
}

function addSale($, selector, quote) {
  const info = saleInfo(quote);
  if (!info) return;
  $(selector).append($('<mark></mark>').text(info.label), $('<s></s>').text(info.before), info.until);
}

// Sample images are static. Never freeze a price or a promotion at build time.
function addExamples($, data) {
  const strip = $('.print-samples').empty();
  if (!strip.length) return;
  for (const key of ['maceta-plantosaurio', 'taza-flotante', 'motor-nema-17']) {
    const piece = data.pieces.find(p => pieceKey(p) === key);
    const section = piece && data.sections.find(s => s.id === piece.section_id);
    if (!section) continue;
    const quote = initialQuote(piece);
    if (!quote.unitPrice) continue;
    const link = $('<a class="print-sample"></a>').attr('href', piecePath(section, piece)).attr('data-sample', piece.id);
    link.append($('<img loading="lazy" decoding="async">').attr('src', coverImage(piece)).attr('alt', imageAlt(piece)));
    link.append($('<h3></h3>').text(piece.title), $('<span></span>').text(quote.size),
      $('<span></span>').text(quote.label), $('<strong></strong>').text('Ver precio'));
    strip.append(link);
  }
  if (strip.children().length) $('.print-examples').removeAttr('hidden');
}

export function quoteWithExamples(html, data) {
  const $ = load(html);
  addExamples($, data);
  return $.html();
}

// The homepage stays static. The browser refreshes its cards from the live catalog.
function setNavigation($, data) {
  const sets = data.sections.find(s => s.id === setSection);
  if (sets && data.pieces.some(p => p.section_id === sets.id)) {
    $('.sets-link').removeAttr('hidden').attr('href', sectionPath(sets)).text(sectionName(sets));
  }
}

export function homeWithLinks(html, data) {
  const $ = load(html);
  $('#catalog-status').empty();
  setNavigation($, data);
  const wall = $('#collection-wall').empty();
  for (const section of data.sections) {
    const pieces = inCollection(data, section);
    const poster = sectionPoster(section, pieces);
    if (!poster.src) continue;
    const card = $('<a class="collection-poster"></a>')
      .attr('href', sectionPath(section)).attr('data-art', poster.art);
    if (poster.edited) card.attr('data-edited', '');
    const image = $('<img class="poster-art" loading="lazy" decoding="async">')
      .attr('src', poster.src).attr('alt', poster.alt);
    if (poster.panorama) {
      const source = $('<source>').attr('media', poster.panorama.media).attr('srcset', poster.panorama.src);
      card.append($('<picture></picture>').append(source, image));
    } else card.append(image);
    const top = $('<div class="poster-top"><span class="poster-count"></span><span class="poster-arrow" data-icon="upRight"></span></div>');
    const unit = section.id === setSection ? 'conjunto' : 'pieza';
    top.find('.poster-count').text(pieces.length + ' ' + unit + (pieces.length === 1 ? '' : 's'));
    const caption = $('<div class="poster-caption"></div>')
      .append($('<h3></h3>').text(collectionCopy(section).card));
    if (poster.caption) caption.append($('<span class="poster-credit"></span>').text(poster.caption));
    wall.append(card.append(top, caption));
  }
  addExamples($, data);
  $('[data-icon]').each((_, el) => $(el).html(icon($(el).attr('data-icon'))));
  return $.html();
}

function metadata($, section, pieces, piece, { title, description }, selection) {
  const path = piece ? piecePath(section, piece) : sectionPath(section);
  const url = absolute(path);
  const poster = !piece && sectionPoster(section, pieces);
  const photos = piece ? images(piece) : poster.src ? [absolute(poster.src)] : [];
  const label = sectionName(section);
  const pageTitle = title + ' | Capa a Capa 3D';
  $('title').text(pageTitle);
  $('link[rel=canonical]').attr('href', url);
  $('meta[name=description],meta[property="og:description"]').attr('content', description);
  $('meta[property="og:url"]').attr('content', url);
  $('meta[property="og:title"]').attr('content', pageTitle);
  if (photos.length) {
    $('meta[property="og:image"]').attr('content', photos[0]);
    $('meta[property="og:image:alt"]').attr('content', piece ? imageAlt(piece) : poster.alt);
  }
  if (!pieces.length) $('meta[name=robots]').attr('content', 'noindex, follow');
  const crumbs = [['Inicio', '/'], [label, sectionPath(section)]];
  if (piece) crumbs.push([piece.title, path]);
  const product = piece && selection.quote.unitPrice;
  if (product) {
    $('meta[property="og:type"]').attr('content', 'product');
    $('head').append($('<meta property="product:price:amount">').attr('content', String(selection.quote.unitPrice)),
      '<meta property="product:price:currency" content="COP">');
  }
  const main = product ? {
    '@type': 'Product', '@id': url + '#pieza', name: piece.title, url, sku: piece.id,
    brand: { '@type': 'Brand', name: 'Capa a Capa 3D' },
    manufacturer: { '@id': site + '/#taller' }, mpn: piece.id,
    image: photos, category: label, description: piece.description || description,
    size: selection.quote.size || undefined,
    ...selectionFields(url, selection.quote, selection.finish),
    ...reviewFields(selection.reviews),
  } : piece ? {
    '@type': 'Service', name: 'Impresión 3D de ' + piece.title, url,
    category: label, description, image: photos,
    serviceType: 'Impresión 3D por encargo',
    serviceOutput: { '@type': 'Thing', name: piece.title, identifier: piece.id, image: photos },
    areaServed: { '@type': 'Country', name: 'Colombia' },
    provider: { '@id': site + '/#taller' },
  } : {
    '@type': 'CollectionPage', name: title, url, inLanguage: 'es-CO', description,
    image: photos[0],
    mainEntity: { '@type': 'ItemList', numberOfItems: pieces.length,
      itemListElement: pieces.map((p, i) => ({
        '@type': 'ListItem', position: i + 1, name: p.title, url: absolute(piecePath(section, p)),
        image: coverImage(p) ? absolute(coverImage(p)) : undefined,
      })),
    },
  };
  const graph = [
    main,
    { '@type': 'OnlineStore', '@id': site + '/#taller', name: 'Capa a Capa 3D', url: site + '/',
      hasMerchantReturnPolicy: workshopPolicy },
    { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, link], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: absolute(link),
    })) },
  ];
  $('script[type="application/ld+json"]').text(json({ '@context': 'https://schema.org', '@graph': graph }));
}

export function catalogPage(html, data, section, piece, reviews) {
  const pieces = inCollection(data, section);
  const category = collectionCopy(section, pieces.length);
  const current = piece || pieces[0];
  const design = current && designFor(current);
  const finish = current && initialFinish(design, current);
  const quote = current && quoteFor(current, finish);
  const $ = load(html);
  metadata($, section, pieces, piece, piece ? pieceCopy(piece, quote) : category, { quote, finish, reviews });
  $('link[rel=preload], .hero, .print-examples').remove();
  $('a[href="#inicio"]').attr('href', '/');
  $('header a[href="#catalogo"]').attr('href', '/#catalogo');
  setNavigation($, data);
  $('#catalogo').attr('data-section-id', section.id);
  if (section.slug === 'llaveritos') $('#catalogo').attr('data-keychains', '');
  $('#gallery-context, #collection-wall').empty().attr('hidden', '');
  $('#catalog-status').empty();
  const trail = $('<nav class="catalog-trail" aria-label="Ruta del catálogo"><a id="back-collections" class="gallery-back" href="/#catalogo"><span data-icon="left"></span>Catálogo</a></nav>');
  if (piece) {
    $('#catalogo').attr('data-piece-id', piece.id);
    trail.append('<span aria-hidden="true">/</span>', $('<a></a>').attr('href', sectionPath(section)).text(sectionName(section)));
  } else {
    $('#catalog-title').replaceWith('<h1 id="catalog-title" tabindex="-1"></h1>');
    $('.gallery-header').after($('<p class="collection-description"></p>').text(category.intro));
  }
  $('#back-collections').replaceWith(trail);
  trail.find('[data-icon]').html(icon('left'));
  $('#catalog-title').text(piece ? sectionName(section) : category.heading).append('<span>.</span>');

  // Real content and navigable links are available even before the 3D viewer loads.
  if (!piece && isSetList(section, pieces)) {
    $('#set-selection').removeAttr('hidden').html(setChooser(section, pieces));
  } else if (current) {
    $('#exhibit').removeAttr('hidden');
    if (isNameTag(current)) $('.figure-studio').addClass('named');
    $('#stage-image').attr('src', coverImage(current)).attr('alt', imageAlt(current)).attr('fetchpriority', 'high');
    if (piece) $('#feature-title').replaceWith($('<h1 id="feature-title" aria-live="polite"></h1>').text(piece.title));
    else $('#feature-title').append($('<a class="piece-permalink"></a>').attr('href', piecePath(section, current)).text(current.title));
    $('#feature-description').text(current.description || '');
    const related = relatedFigures(current, data.pieces, data.sections);
    if (related) $('#related-figures').removeAttr('hidden').html(related);
    const guideUrl = assemblyGuide(current);
    if (guideUrl) $('#assembly-guide-link').removeAttr('hidden').attr('href', guideUrl);
    const customSize = sizeInquiry(current);
    if (customSize) $('#custom-size-link').removeAttr('hidden').attr('href', customSize);
    $('#review-piece').text(current.title);
    if (reviews) {
      const summary = reviewSummary(reviews);
      $('#resenas').attr('data-for-piece', current.id).attr('data-total', String(reviews.count));
      $('#review-link').text(summary.link);
      $('#review-summary').text(summary.text);
      $('#review-list').html(reviewRows(reviews.entries));
    }
    if (section.slug === 'ingenieria') $('.drawing-quote').removeAttr('hidden');
    $('#figure-price .price-amount').text(quote.amount);
    addSale($, '#figure-price .sale-info', quote);
    const alternate = alternateSale(current, finish);
    if (alternate) $('#alternate-sale').removeAttr('hidden').text(alternate);
    $('#figure-price .price-size').text(quote.size);
    $('#figure-price .price-note').text(quote.note);
    $('#figure-order').attr('href', quote.href);
    const file = fileFor(current);
    if (file) {
      const offer = $('#figure-file').removeAttr('hidden').attr('href', file.url);
      const { info, price } = fileOffer(file);
      offer.find('small').text(info);
      offer.find('b').text(price);
      addSale($, '#figure-file .sale-info', file);
    }
    $('#single-color').attr('aria-pressed', String(!finish.design));
    $('#mix-colors').attr('aria-pressed', 'false');
    if (design?.whiteBaseOnly) {
      $('#single-color').text('En blanco');
      $('#mix-colors, #swatches').attr('hidden', '');
    }
    if (design?.darkStudio) $('.figure-stage').addClass('night-studio');
    if (finish.design?.note) $('#figure-note').text(finish.design.note);
    if (design) $('#piece-design').removeAttr('hidden').text(designLabel(design))
      .attr('aria-pressed', String(Boolean(finish.design)));
    $('#finish-name').text(finish.design?.name || colorLabel(finish));
    const set = setFor(current);
    if (set) {
      $('.figure-studio').addClass('set-offer');
      $('.figure-stage').addClass('wide-piece has-painting');
      $('#set-inventory').removeAttr('hidden').html(setInventory(current));
      $('#set-jump').removeAttr('hidden').text('Ver las ' + set.count + ' ↓');
      $('#finish-name').text('El acabado se aplica a toda la colección.');
      const [single, painted] = setPrices(current);
      $('#single-color').append($('<small></small>').text(single.amount.replace(' COP', '')));
      $('#piece-design').append($('<small></small>').text(painted.amount.replace(' COP', '')));
      $('#index-title').text('Colecciones completas');
    }
    $('#index-count').text(String(pieces.length));
    for (const p of pieces) {
      const tile = $('<a class="piece-tile"></a>').attr('href', piecePath(section, p));
      const { src, alt, price, badge } = tileInfo(p);
      tile.append($('<img loading="lazy" decoding="async">').attr('src', src).attr('alt', alt),
        $('<span></span>').text(p.title), $('<small></small>').text(price));
      if (badge) tile.append($('<mark></mark>').text(badge));
      $('#piece-strip').append(tile);
    }
  } else $('#catalog-status').text('Aún no hay piezas en esta colección.');
  // Reuse the same public snapshot for search and viewer so they agree with this response.
  const snapshot = { ...data, pieces: data.pieces.map(({ promotions, ...p }) => p) };
  $('body').append($('<script type="application/json" id="catalog-data"></script>').text(json(snapshot)));
  return $.html();
}
