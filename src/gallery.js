import { catalog, el, icon, imageUrl } from './shared.js';
import { viewLabel } from './turntable.js';
import { createModelDisplay } from './model-display.js';

// Each studio portrait belongs to a specific model and its original cover.
// Edited covers and new collections use the images chosen in the panel.
const portraits = [
  ['marea', 'marea', 'marea'],
  ['dragon-cristal', 'dragon-cristal', 'cristal'],
  ['giro/mano-anillos', 'mano-anillos', 'joyas'],
  ['coleccion/figura-anime', 'figura-anime', 'personajes'],
  ['coleccion/esfera-navidena', 'esfera-navidena', 'navidad'],
  ['calavera', 'calavera', 'halloween'],
];
const $ = (id) => document.getElementById(id);
const pieceCount = (n) => n + (n === 1 ? ' pieza' : ' piezas');
const normalize = (value) =>
  value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const portraitOf = (piece) =>
  portraits.find(
    ([model, source]) =>
      piece.model === model && piece.images[0] === '/media/' + source + '.webp',
  )?.[2];
const portraitUrl = (name) => '/colecciones/' + name + '.webp';

function collectionPoster(section, pieces) {
  const card = el('a', 'collection-poster');
  card.href = '#catalogo/' + section.id;
  card.setAttribute(
    'aria-label',
    section.name + ', ' + pieceCount(pieces.length),
  );
  const cover = pieces.find(portraitOf) || pieces[0];
  const portrait = cover && portraitOf(cover);
  card.dataset.art = portrait || (cover ? 'photo' : 'empty');
  if (cover) {
    const art = el('img', 'poster-art');
    art.src = portrait ? portraitUrl(portrait) : imageUrl(cover.images[0]);
    art.loading = 'lazy';
    art.decoding = 'async';
    art.alt = '';
    card.append(art);
  }
  const top = el('div', 'poster-top');
  top.append(el('span', 'poster-count', pieceCount(pieces.length)));
  const arrow = el('span', 'poster-arrow');
  arrow.innerHTML = icon('upRight');
  top.append(arrow);
  const caption = el('div', 'poster-caption');
  caption.append(el('h3', '', section.name));
  if (cover) caption.append(el('span', 'poster-credit', cover.title));
  card.append(top, caption);
  return card;
}

export function mountGallery(openDetail) {
  const search = $('piece-search');
  const wall = $('collection-wall');
  const exhibit = $('exhibit');
  const strip = $('piece-strip');
  const status = $('catalog-status');
  let sections, pieces;
  let results = [],
    selection = 0,
    section = null;
  const names = new Map();
  const display = createModelDisplay();
  const spin = $('open-spin');
  const stagePhoto = $('stage-photo');
  const stageView = $('stage-view');
  const picture = $('stage-image');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  picture.onload = () => {
    if (!reducedMotion.matches)
      picture.animate(
        [
          { opacity: 0.65, transform: 'scale(.985)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 210, easing: 'ease-out' },
      );
  };
  const imageCount = () => {
    const count = results[selection]?.images.length || 0;
    return count + (count === 1 ? ' imagen' : ' imágenes');
  };

  function closeSpin() {
    display.close();
    stageView.hidden = true;
    stagePhoto.hidden = false;
    spin.disabled = false;
    spin.setAttribute('aria-pressed', 'false');
    const model = results[selection]?.model;
    $('spin-label').textContent = model ? viewLabel(model) : '';
    $('stage-category').textContent = imageCount();
  }
  spin.onclick = async () => {
    if (display.active) {
      closeSpin();
      return;
    }
    spin.disabled = true;
    $('spin-label').textContent = 'Cargando vista…';
    stagePhoto.hidden = true;
    stageView.hidden = false;
    try {
      if (!(await display.open(stageView, results[selection].model))) return;
      spin.disabled = false;
      spin.setAttribute('aria-pressed', 'true');
      $('stage-category').textContent = 'Vista 3D';
      $('spin-label').textContent = 'Volver a la foto';
    } catch {
      closeSpin();
      $('spin-label').textContent = 'Reintentar vista 3D';
    }
  };

  function showPiece(index, reveal = false) {
    selection = index;
    const piece = results[index];
    closeSpin();
    const portrait = portraitOf(piece);
    stagePhoto.dataset.art = portrait || 'photo';
    picture.src = portrait ? portraitUrl(portrait) : imageUrl(piece.images[0]);
    picture.alt = piece.title;
    $('stage-photo').setAttribute('aria-label', 'Ver ficha de ' + piece.title);
    $('feature-title').textContent = piece.title;
    $('stage-page').textContent = pad(index + 1) + ' / ' + pad(results.length);
    $('open-spin').hidden = !piece.model;
    $('piece-prev').disabled = $('piece-next').disabled = results.length < 2;
    Array.from(strip.children).forEach((button, i) =>
      button.setAttribute('aria-pressed', String(i === index)),
    );
    if (reveal) {
      const tile = strip.children[index];
      const narrow = matchMedia('(max-width: 720px)').matches;
      if (narrow)
        strip.scrollLeft =
          tile.offsetLeft - (strip.clientWidth - tile.clientWidth) / 2;
      else
        strip.scrollTop =
          tile.offsetTop - (strip.clientHeight - tile.clientHeight) / 2;
    }
  }
  function detail() {
    const p = results[selection];
    closeSpin();
    if (p) openDetail(p, names.get(p.section_id) || '');
  }
  const step = (offset) =>
    showPiece((selection + results.length + offset) % results.length, true);
  $('open-piece').onclick = detail;
  $('piece-prev').onclick = () => step(-1);
  $('piece-next').onclick = () => step(1);
  let touch,
    swiped = false;
  stagePhoto.onpointerdown = (event) => {
    swiped = false;
    touch =
      event.isPrimary && event.pointerType !== 'mouse'
        ? [event.clientX, event.clientY]
        : null;
  };
  stagePhoto.onpointercancel = () => {
    touch = null;
  };
  stagePhoto.onpointerup = (event) => {
    if (!touch || !event.isPrimary) return;
    const dx = event.clientX - touch[0],
      dy = event.clientY - touch[1];
    touch = null;
    if (results.length > 1 && Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) {
      swiped = true;
      step(dx < 0 ? 1 : -1);
    }
  };
  stagePhoto.onclick = (event) => {
    if (!swiped || !event.detail) detail();
  };

  function render() {
    const query = normalize(search.value.trim());
    const scope = location.hash.slice('#catalogo/'.length);
    section =
      location.hash.startsWith('#catalogo/') &&
      sections.find((s) => s.id === scope);
    const all = location.hash === '#catalogo/todas';
    const overview = !query && !section && !all;
    wall.hidden = $('gallery-foot').hidden = !overview;
    $('back-collections').hidden = overview;
    const heading = query
      ? 'Resultados'
      : section?.name || (all ? 'Todas las piezas' : 'Colecciones');
    $('catalog-title').replaceChildren(
      document.createTextNode(heading),
      el('span', '', '.'),
    );
    $('gallery-context').hidden = !overview;
    exhibit.hidden = overview;
    status.replaceChildren();
    if (overview) {
      closeSpin();
      if (!sections.length)
        status.textContent = 'El taller está preparando sus colecciones.';
      $('see-all').hidden = !pieces.length;
      return;
    }
    results = query
      ? pieces.filter((p) =>
          normalize(p.title + ' ' + (names.get(p.section_id) || '')).includes(
            query,
          ),
        )
      : section
        ? pieces.filter((p) => p.section_id === section.id)
        : pieces;
    $('index-title').textContent = query
      ? 'Coincidencias'
      : all
        ? 'Índice de piezas'
        : 'Piezas de la colección';
    $('index-count').textContent = String(results.length);
    if (!results.length) {
      closeSpin();
      exhibit.hidden = true;
      status.append(
        document.createTextNode(
          query
            ? 'No encontramos piezas para «' + search.value.trim() + '». '
            : 'Aún no hay piezas en esta colección. ',
        ),
      );
      const reset = el(
        'button',
        'gallery-link',
        query ? 'Limpiar búsqueda' : 'Explorar colecciones',
      );
      reset.onclick = query
        ? () => {
            search.value = '';
            render();
            search.focus();
          }
        : back;
      status.append(reset);
      return;
    }
    const thumbs = results.map((p, i) => {
      const b = el('button', 'piece-tile');
      const img = el('img');
      img.alt = '';
      img.src = imageUrl(p.images[0]);
      img.loading = 'lazy';
      img.decoding = 'async';
      b.append(img, el('span', '', p.title));
      b.onclick = () => showPiece(i);
      return b;
    });
    strip.replaceChildren(...thumbs);
    strip.scrollTo(0, 0);
    showPiece(0);
  }

  function focusHeading() {
    $('catalog-title').focus({ preventScroll: true });
    $('catalogo').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function back() {
    search.value = '';
    if (location.hash !== '#catalogo') location.hash = 'catalogo';
    else {
      render();
      focusHeading();
    }
  }
  $('back-collections').onclick = back;

  async function load() {
    status.textContent = 'Cargando las colecciones…';
    try {
      ({ sections, pieces } = await catalog());
      for (const s of sections) names.set(s.id, s.name);
      wall.replaceChildren(
        ...sections.map((s) =>
          collectionPoster(
            s,
            pieces.filter((p) => p.section_id === s.id),
          ),
        ),
      );
      $('gallery-total').textContent =
        sections.length +
        (sections.length === 1 ? ' colección' : ' colecciones') +
        ' · ' +
        pieceCount(pieces.length);
      render();
      if (location.hash.startsWith('#catalogo/')) focusHeading();
    } catch {
      const retry = el('button', 'gallery-link', 'Volver a intentar');
      retry.onclick = load;
      status.replaceChildren(
        document.createTextNode('No se pudieron cargar las colecciones. '),
        retry,
      );
    }
  }
  search.addEventListener('input', () => {
    if (pieces) render();
  });
  window.addEventListener('hashchange', () => {
    if (!pieces) return;
    search.value = '';
    render();
    if (location.hash.startsWith('#catalogo')) focusHeading();
  });
  load();
}
