import { isSetList, setFor, setSection } from './sets.js';
import { relatedFigures, setChooser } from './set-catalog.js';
import { mountSetGallery } from './set-gallery.js';
import { catalog, db, el, icon, imageUrl } from './shared.js';
import { sectionQuery } from './catalog-data.js';
import { sectionPath, piecePath, withPaths } from './catalog-paths.js';
import { hexColors, isStudioPhoto, mountFilaments, showQuote } from './filaments.js';
import { designFor, engineeringSpec, initialFinish, isEngineering, pieceKey, white } from './finishes.js';
import { studioPrint } from './turntable.js';
import { createModelDisplay } from './model-display.js';
import { photoDesign } from './photo-design.js';
import { track } from './analytics.js';
import { collectionPoster, pieceCount } from './section-poster.js';
import { accessoryGroup, catalogSearch, collectionCopy, sectionName } from './collections.js';
import { assemblyGuide, coverImage, imageAlt, sizeInquiry, tileInfo } from './catalog-media.js';
import { updateExamples, watchPrices } from './live-prices.js';
import { siestaNumber } from './siesta.js';
import { mountCart } from './cart-shop.js';
import { mountKeychains } from './siesta-shop.js';
import { isNameTag } from './name-tag.js';
import { mountNameShop } from './tag-shop.js';
import { showKitPreview } from './kit-preview.js';
import { mountReviews } from './reviews.js';

const $ = (id) => document.getElementById(id);
const modified = (event) => event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
const pad = (n) => String(n).padStart(2, '0');

export function mountGallery(openDetail) {
  const page = $('catalogo').dataset;
  const search = $('piece-search');
  const wall = $('collection-wall');
  const exhibit = $('exhibit');
  const selectionPage = $('set-selection');
  const menus = new Map([
    ['ingenieria', { nav: $('engineering-filters'), groupOf: p => engineeringSpec(p)?.group }],
    ['accesorios', { nav: $('accessory-filters'), groupOf: accessoryGroup }],
  ]);
  const groupLink = (menu, hash) => Array.from(menu.nav.children).find(link => link.hash === hash);
  const strip = $('piece-strip');
  const status = $('catalog-status');
  let sections, pieces;
  let results = [],
    selection = 0,
    section = null;
  const sectionsById = new Map();
  const categoryOf = (piece) => sectionsById.get(piece.section_id);
  const linkTo = (piece) => piecePath(categoryOf(piece), piece);
  const hasLegacyRoute = () => location.hash.startsWith('#catalogo/');
  const onPiecePage = () => page.pieceId && !search.value.trim() && !hasLegacyRoute();
  const display = createModelDisplay();
  const cart = mountCart(() => pieces);
  const keychains = mountKeychains(cart);
  const names = mountNameShop(cart);
  const reviews = mountReviews();
  const stagePhoto = $('stage-photo');
  const stageView = $('stage-view');
  const picture = $('stage-image');
  const finishByPiece = new Map();
  let finish = white();
  let photoIndex = 0;
  const sets = mountSetGallery(index => {
    photoIndex = index;
    showPhoto(results[selection]);
  });
  const paintControls = mountFilaments($('filaments'), (next) => {
    const piece = results[selection];
    const changeView = next.design?.key !== finish.design?.key;
    finish = next;
    finishByPiece.set(piece.id, next);
    showQuote('figure', piece, next);
    cart.select(piece, next);
    if (setFor(piece)) sets.select(piece, next);
    if (changeView || !piece.model) showViewer(piece, display.getPose());
    else display.setColors(hexColors(next));
  });

  let photoRequest = 0;
  async function showPhoto(piece, failed = false) {
    const request = ++photoRequest;
    const path = piece.images[photoIndex];
    const studio = isStudioPhoto(piece, path);
    const hasAngles = piece.images.length > 1;
    stageView.hidden = true;
    stagePhoto.hidden = false;
    stagePhoto.disabled = !hasAngles;
    stagePhoto.classList.toggle('sculpture', Boolean(studio));
    $('retry-figure').hidden = !failed;
    if (setFor(piece)) {
      sets.show(photoIndex);
      return;
    }
    if (studio) {
      const view = (photoIndex + 1) + ' / ' + piece.images.length;
      picture.alt = finish.design ? imageAlt(piece, path) : piece.title + ', vista ' + view;
      stagePhoto.setAttribute('aria-label', 'Ver otro ángulo de ' + piece.title);
      $('stage-category').textContent = 'Diseño 3D · ' + view;
      $('figure-hint').textContent = hasAngles ? 'Toca o desliza para cambiar de vista' : '';
      $('figure-note').textContent = 'Vista digital de la figura. El tono puede variar con el filamento.';
      if (!finish.design) {
        try {
          const preview = await studioPrint(path, hexColors(finish));
          if (request === photoRequest) picture.src = preview;
          return;
        } catch {
          if (request !== photoRequest) return;
          $('figure-note').textContent = 'Vista del diseño original. Los colores elegidos se incluirán en tu cotización.';
        }
      }
      picture.src = imageUrl(path);
      return;
    }
    const source = finish.design && !finish.design.photo && photoIndex === 0 ? coverImage(piece) : imageUrl(path);
    picture.src = source;
    picture.alt = imageAlt(piece, source);
    stagePhoto.setAttribute('aria-label', 'Siguiente fotografía de ' + piece.title);
    $('stage-category').textContent = 'Foto ' + (photoIndex + 1) + ' / ' + piece.images.length;
    $('figure-hint').textContent = hasAngles ? 'Toca o desliza para recorrer las fotos' : 'Fotografía del taller';
    if (designFor(piece)?.darkStudio) {
      $('stage-category').textContent = 'Vista 3D · ' + (photoIndex + 1) + ' / ' + piece.images.length;
      $('figure-note').textContent = designFor(piece).note;
      return;
    }
    if (designFor(piece)?.painted) {
      $('stage-category').textContent = 'Referencia · ' + (photoIndex + 1) + ' / ' + piece.images.length;
      $('figure-note').textContent = 'La foto muestra la referencia pintada. Los tonos y detalles pueden variar.';
      return;
    }
    $('figure-note').textContent = 'La foto muestra el acabado original. Puedes elegir tus colores para cotizar.';
  }

  async function showViewer(piece, pose) {
    ++photoRequest;
    display.close();
    stagePhoto.style.removeProperty('--studio-image');
    stagePhoto.classList.remove('sculpture');
    $('retry-figure').hidden = true;
    if (!piece.model) {
      if (finish.design?.photo) {
        stageView.hidden = true;
        stagePhoto.hidden = false;
        stagePhoto.disabled = true;
        const requested = finish.design;
        picture.src = coverImage(piece);
        stagePhoto.setAttribute('aria-label', imageAlt(piece));
        try {
          const preview = await photoDesign(requested);
          if (finish.design !== requested || results[selection] !== piece) return;
          picture.src = preview;
          if (requested.photo === 'studio') stagePhoto.style.setProperty('--studio-image', 'url("' + preview + '")');
        } catch {
          if (finish.design === requested && results[selection] === piece) showPhoto(piece);
          return;
        }
        picture.alt = imageAlt(piece) + ', acabado ' + finish.design.name;
        $('stage-category').textContent = requested.photo === 'studio' ? 'Simulación' : 'Vista del diseño';
        $('figure-hint').textContent = '';
        $('figure-note').textContent = requested.photo === 'studio'
          ? 'Vista simulada del acabado. Puedes comparar con las imágenes originales en la ficha.'
          : 'Simulación sobre la foto de la pieza. Consulta las fotos originales en la ficha.';
      } else showPhoto(piece);
      return;
    }
    picture.src = finish.design ? coverImage(piece) : imageUrl(piece.images[0]);
    picture.alt = finish.design ? imageAlt(piece) : piece.title;
    stagePhoto.disabled = true;
    stagePhoto.hidden = false;
    stageView.hidden = false;
    stageView.classList.add('loading-model');
    $('figure-hint').textContent = '';
    $('figure-note').textContent = finish.design?.painted
      ? 'Incluye impresión y pintura a mano. Los tonos y detalles pueden variar frente a la referencia digital.'
      : finish.design
        ? 'Simulación del acabado. El tono puede variar con el filamento.'
        : 'Vista aproximada del filamento y sus capas de color.';
    if (isEngineering(piece))
      $('figure-note').textContent = 'Modelo de referencia. Confirma medidas, material y condiciones de uso antes de imprimir.';
    else if (finish.design?.note) {
      const { key, note } = finish.design;
      const paintedDetails = !finish.design.filamentOnly &&
        (key.startsWith('repisa-') || key.startsWith('portacelular-'));
      $('figure-note').textContent = paintedDetails ? 'Detalles pintados a mano. ' + note : note;
    } else if (designFor(piece)?.whiteBaseOnly)
      $('figure-note').textContent = 'Pieza impresa en blanco, sin pintar. Puedes darle tu propio acabado.';
    $('stage-category').textContent = 'Cargando la figura…';
    try {
      const onMechanism = showing => {
        $('stage-category').textContent = showing ? 'Mecanismo' : 'Vista 360°';
        $('figure-hint').textContent = showing
          ? (finish.design?.mechanism?.loop ? 'Desliza para girar el mecanismo' : 'Desliza para abrir y cerrar')
          : 'Arrastra para girar';
      };
      if (!(await display.open(stageView, piece.model, {
        colors: hexColors(finish), design: finish.design, pose, onMechanism,
      }))) return;
      stagePhoto.hidden = true;
      stageView.classList.remove('loading-model');
      $('stage-category').textContent = finish.design?.painted ? 'Referencia · 360°'
        : piece.model.startsWith('despiece/') ? 'Despiece · 360°' : 'Vista 360°';
      $('figure-hint').textContent = finish.design?.mechanism ? 'Arrastra o usa el deslizador' : 'Arrastra para girar';
    } catch {
      showPhoto(piece, true);
    }
  }

  let viewedPiece;
  function measurePiece(piece) {
    if (viewedPiece === piece.id) return;
    viewedPiece = piece.id;
    track('view_item', {
      items: [{ item_id: piece.id, item_name: piece.title, item_category: categoryOf(piece)?.name }],
    });
  }
  function measureCollection(heading) {
    track('view_item_list', {
      item_list_name: heading,
      items: results.slice(0, 20).map((piece, index) => ({
        item_id: piece.id, item_name: piece.title, index,
      })),
    });
  }
  // A visitor may open a shared piece link, then accept while viewing it.
  document.addEventListener('analytics-ready', () => {
    if (exhibit.hidden || search.value.trim() || !results[selection]) return;
    viewedPiece = null;
    measureCollection(section?.name || 'Todas las piezas');
    measurePiece(results[selection]);
  }, { once: true });
  function showPiece(index, reveal = false, measure = true) {
    selection = index;
    const piece = results[index];
    const animal = siestaNumber(piece);
    if (!$('key-families').hidden) {
      const active = animal ? $('family-animals') : $('family-name');
      for (const link of $('key-families').children) {
        if (link === active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
    keychains.close();
    names.close();
    const design = designFor(piece);
    const stage = stageView.closest('.figure-stage');
    stage.classList.toggle('has-painting', Boolean(design?.painted));
    stage.classList.toggle('has-monochrome', Boolean(design?.monochrome));
    stage.classList.toggle('wide-piece', Boolean(design?.wide));
    stage.classList.toggle('studio-photo', design?.photo === 'studio');
    stage.classList.toggle('has-interior', Boolean(design?.detailLabel));
    stage.classList.toggle('night-studio', Boolean(design?.darkStudio));
    stage.classList.toggle('rim-light', design?.key === 'xenomorfo');
    // The two-camera viewer needs space for a long legend on either backdrop.
    stage.classList.toggle('studio-palette', Boolean(design?.detailView && design.inks?.length >= 5));
    photoIndex = 0;
    finish = finishByPiece.get(piece.id) ?? initialFinish(design, piece);
    if (!animal && !isNameTag(piece)) {
      paintControls(finish, design);
      showQuote('figure', piece, finish);
      cart.select(piece, finish);
    }
    sets.select(piece, finish);
    const title = $('feature-title');
    if (page.pieceId === piece.id) title.textContent = piece.title;
    else {
      const link = el('a', 'piece-permalink', piece.title);
      link.href = linkTo(piece);
      link.title = 'Abrir página de ' + piece.title;
      link.insertAdjacentHTML('beforeend', icon('upRight'));
      title.replaceChildren(link);
    }
    $('feature-description').textContent = piece.description;
    const related = $('related-figures');
    related.innerHTML = relatedFigures(piece, pieces, sections);
    related.hidden = !related.childElementCount;
    for (const [id, href] of [['custom-size-link', sizeInquiry(piece)], ['assembly-guide-link', assemblyGuide(piece)]]) {
      const link = $(id);
      link.hidden = !href;
      if (href) link.href = href;
      else link.removeAttribute('href');
    }
    reviews.show(piece);
    showKitPreview(piece);
    document.querySelector('.drawing-quote').hidden = !isEngineering(piece);
    $('stage-page').textContent = pad(index + 1) + ' / ' + pad(results.length);
    for (const [direction, offset] of [['prev', -1], ['next', 1]]) {
      const button = $('piece-' + direction);
      const neighbor = results[(index + results.length + offset) % results.length];
      button.disabled = results.length < 2;
      button.title = neighbor.title;
      const preview = button.querySelector('img');
      preview.hidden = Boolean(animal) || results.length < 3 || (!piece.model && !design)
        || Boolean(design?.wide || design?.detailLabel || design?.photo === 'studio');
      if (!preview.hidden) preview.src = coverImage(neighbor);
    }
    Array.from(strip.children).forEach((tile, i) => {
      if (i === index) tile.setAttribute('aria-current', 'true');
      else tile.removeAttribute('aria-current');
    });
    if (reveal) {
      const tile = strip.children[index];
      strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.clientWidth) / 2;
    }
    if (animal || isNameTag(piece)) {
      ++photoRequest;
      display.close();
      if (animal) keychains.show(piece);
      else names.show(piece);
    } else showViewer(piece);
    if (measure) measurePiece(piece);
  }
  // Keep a dedicated page's URL, breadcrumb and product heading in sync.
  // Collections and search results allow in-place browsing without history entries.
  function step(offset) {
    const index = (selection + results.length + offset) % results.length;
    if (onPiecePage()) location.assign(linkTo(results[index]));
    else showPiece(index, true);
  }
  strip.addEventListener('keydown', (event) => {
    if (modified(event)) return;
    const tile = event.target.closest('.piece-tile');
    if (!tile) return;
    if (event.key === ' ') {
      event.preventDefault();
      tile.click();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const offset = event.key === 'ArrowLeft' ? -1 : 1;
      const index = Array.from(strip.children).indexOf(tile);
      const next = (index + results.length + offset) % results.length;
      strip.children[next].focus();
      if (!onPiecePage() && next !== selection) showPiece(next, true);
    }
  });
  $('open-piece').onclick = () => {
    const piece = results[selection];
    openDetail(piece, sectionName(categoryOf(piece)), finish);
  };
  $('retry-figure').onclick = () => siestaNumber(results[selection]) ? keychains.retry() : showViewer(results[selection]);
  $('piece-prev').onclick = () => step(-1);
  $('piece-next').onclick = () => step(1);
  function stepPhoto(direction) {
    const piece = results[selection];
    if (finish.design?.photo || stagePhoto.disabled) return;
    photoIndex = (photoIndex + direction + piece.images.length) % piece.images.length;
    showPhoto(piece, Boolean(piece.model));
  }
  let photoDrag, skipPhotoClick = false;
  stagePhoto.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    skipPhotoClick = false;
    photoDrag = event.clientX;
    stagePhoto.setPointerCapture(event.pointerId);
  };
  stagePhoto.onpointercancel = () => { photoDrag = undefined; };
  stagePhoto.onpointerup = (event) => {
    if (photoDrag === undefined || !event.isPrimary) return;
    const distance = event.clientX - photoDrag;
    photoDrag = undefined;
    if (Math.abs(distance) > 28) {
      skipPhotoClick = true;
      stepPhoto(distance < 0 ? 1 : -1);
    }
  };
  stagePhoto.onclick = (event) => {
    if (!skipPhotoClick || !event.detail) stepPhoto(1);
    skipPhotoClick = false;
  };
  function filterCollection(list, menu) {
    const groups = Array.from(menu.nav.children);
    const active = groupLink(menu, location.hash);
    for (const link of groups) {
      const group = link.dataset.group;
      const count = group ? list.filter(p => menu.groupOf(p) === group).length : list.length;
      link.hidden = !count;
      link.querySelector('span').textContent = count;
      link.removeAttribute('aria-current');
    }
    const selected = active && !active.hidden ? active : groups[0];
    selected.setAttribute('aria-current', 'true');
    const group = selected.dataset.group;
    return group ? list.filter(p => menu.groupOf(p) === group) : list;
  }

  function render() {
    keychains.close();
    names.close();
    viewedPiece = null;
    const query = search.value.trim();
    const matches = query && catalogSearch(query);
    const legacy = hasLegacyRoute();
    const [scope, requestedKey] = legacy
      ? location.hash.slice('#catalogo/'.length).split('/')
      : [page.sectionId, page.pieceId];
    section = sectionsById.get(scope);
    $('catalogo').toggleAttribute('data-keychains', section?.slug === 'llaveritos' && !query);
    const all = scope === 'todas';
    const overview = !query && !section && !all;
    wall.hidden = $('gallery-foot').hidden = !overview;
    $('back-collections').hidden = overview;
    const heading = query
      ? 'Resultados'
      : section ? (requestedKey ? sectionName(section) : collectionCopy(section).heading)
        : all ? 'Todas las piezas' : 'Catálogo';
    $('catalog-title').replaceChildren(
      document.createTextNode(heading),
      el('span', '', '.'),
    );
    $('gallery-context').hidden = !overview;
    const intro = document.querySelector('.collection-description');
    if (intro) intro.hidden = Boolean(query || legacy);
    exhibit.hidden = overview;
    selectionPage.hidden = true;
    const filter = !query && !requestedKey && menus.get(section?.slug);
    for (const menu of menus.values()) menu.nav.hidden = filter !== menu;
    status.replaceChildren();
    $('key-families').hidden = true;
    if (overview) {
      display.close();
      if (!sections.length)
        status.textContent = 'El taller está preparando sus colecciones.';
      else if (scope)
        status.textContent = 'Esta sección ya no está disponible. Explora el catálogo.';
      $('see-all').hidden = !pieces.length;
      return;
    }
    results = query
      ? pieces.filter(p => matches(p, categoryOf(p), engineeringSpec(p)?.group))
      : section
        ? pieces.filter((p) => p.section_id === section.id)
        : pieces;
    if (!query && !requestedKey && isSetList(section, results)) {
      display.close();
      exhibit.hidden = true;
      selectionPage.innerHTML = setChooser(section, results);
      selectionPage.hidden = false;
      measureCollection(heading);
      return;
    }
    if (filter) results = filterCollection(results, filter);
    if (section?.slug === 'llaveritos' && !query && !requestedKey) {
      const named = results.findIndex(isNameTag);
      const animals = results.filter(siestaNumber);
      if (named >= 0 && animals.length) {
        $('key-families').hidden = false;
        $('family-animals').querySelector('span').textContent = animals.length;
        for (const [id, i] of [['family-name', named], ['family-animals', results.indexOf(animals[0])]]) {
          const link = $(id);
          link.href = linkTo(results[i]);
          link.onclick = e => {
            if (e.button !== 0 || modified(e)) return;
            e.preventDefault();
            if (!link.hasAttribute('aria-current')) showPiece(i, true);
          };
        }
      }
    }
    $('index-title').textContent = query
      ? 'Coincidencias'
      : all
        ? 'Índice de piezas'
        : section?.id === setSection ? 'Colecciones completas' : 'Piezas de la colección';
    $('index-count').textContent = String(results.length);
    const hasRequest = section && !query && requestedKey;
    const requested = hasRequest
      ? results.findIndex((piece) =>
          piece.id === requestedKey || (legacy && pieceKey(piece) === requestedKey),
        )
      : -1;
    // A shared link can outlive the piece or a move to another collection.
    if (hasRequest && requested < 0) {
      display.close();
      exhibit.hidden = true;
      const moved = pieces.find((piece) => piece.id === requestedKey);
      const link = el('a', 'gallery-link', 'Ver ' + (moved?.title || sectionName(section)));
      link.href = moved ? linkTo(moved) : sectionPath(section);
      status.append('Esta pieza ya no está en la colección. ', link);
      return;
    }
    if (!results.length) {
      display.close();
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
        query ? 'Limpiar búsqueda' : 'Explorar catálogo',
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
      const tile = el('a', 'piece-tile');
      tile.href = linkTo(p);
      const img = el('img');
      const { src, alt, price, badge } = tileInfo(p);
      img.alt = alt;
      img.src = src;
      img.loading = 'lazy';
      img.decoding = 'async';
      tile.append(img, el('span', '', p.title), el('small', '', price));
      if (badge) tile.append(el('mark', '', badge));
      // Preserve normal link behavior on product pages and for new tabs.
      tile.onclick = (event) => {
        if (event.button !== 0 || modified(event)) return;
        if (onPiecePage() && i !== selection) return;
        event.preventDefault();
        if (i !== selection) showPiece(i);
        if (siestaNumber(p) || isNameTag(p)) keychains.focus();
      };
      return tile;
    });
    strip.replaceChildren(...thumbs);
    strip.scrollTo(0, 0);
    // Typing rerenders results on every keystroke. Only measure actual browsing.
    if (!query) measureCollection(section?.name || heading);
    if (requested >= 0) {
      const piece = results[requested];
      const design = legacy && designFor(piece);
      if (design && !finishByPiece.has(piece.id))
        finishByPiece.set(piece.id, { ...white(), design });
      showPiece(requested, true);
    } else showPiece(0, false, !query);
  }

  function focusHeading() {
    $('catalog-title').focus({ preventScroll: true });
    $('catalogo').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function back() {
    search.value = '';
    if (page.sectionId) location.assign('/#catalogo');
    else if (location.hash !== '#catalogo') location.hash = 'catalogo';
    else {
      render();
      focusHeading();
    }
  }
  const backLink = $('back-collections');
  if (!page.sectionId || !backLink.matches('a[href]')) {
    backLink.onclick = (event) => {
      if (modified(event)) return;
      event.preventDefault();
      back();
    };
  }

  function drawSections() {
    sectionsById.clear();
    for (const s of sections) sectionsById.set(s.id, s);
    const nav = document.querySelector('.sets-link');
    const sets = sectionsById.get(setSection);
    nav.hidden = !sets || !pieces.some(p => p.section_id === setSection);
    if (!nav.hidden) {
      nav.href = sectionPath(sets);
      nav.textContent = sectionName(sets);
    }
    wall.replaceChildren(...sections.map(s =>
      collectionPoster(s, pieces.filter(p => p.section_id === s.id))));
    $('gallery-total').textContent = sections.length +
      (sections.length === 1 ? ' sección' : ' secciones') + ' · ' + pieceCount(pieces.length);
  }

  // Reflect saves from the panel without restarting the viewer or losing a search.
  let lastCheck = Date.now(), request = 0;
  async function updateSections() {
    const current = ++request;
    const { data, error } = await sectionQuery(db);
    if (error || !pieces || current !== request) return;
    lastCheck = Date.now();
    if (data.length === sections.length && data.every((s, i) =>
      s.id === sections[i].id && s.revision === sections[i].revision)) return;
    sections = withPaths({ sections: data, pieces: [] }).sections;
    drawSections();
    const active = sectionsById.get(page.sectionId);
    if (!active || hasLegacyRoute()) return;
    section = active;
    const copy = collectionCopy(active, pieces.filter(p => p.section_id === active.id).length);
    const intro = document.querySelector('.collection-description');
    if (intro) intro.textContent = copy.intro;
    const crumb = document.querySelector('.catalog-trail a:not(#back-collections)');
    if (crumb) crumb.textContent = sectionName(active);
    if (!search.value.trim()) $('catalog-title').replaceChildren(
      document.createTextNode(page.pieceId ? sectionName(active) : copy.heading), el('span', '', '.'));
  }
  window.addEventListener('storage', event => {
    if (event.key === 'capa:secciones') updateSections();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) updateSections(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && pieces && Date.now() - lastCheck > 30000) updateSections();
  });

  async function load() {
    if (!wall.childElementCount && exhibit.hidden && selectionPage.hidden) status.textContent = 'Cargando el catálogo…';
    try {
      ({ sections, pieces } = await catalog());
      updateExamples(pieces);
      watchPrices(pieces, () => {
        updateExamples(pieces);
        cart.refresh();
        if (!selectionPage.hidden) selectionPage.innerHTML = setChooser(section, results);
        if (exhibit.hidden || !results[selection]) return;
        if (siestaNumber(results[selection])) keychains.refresh();
        else if (isNameTag(results[selection])) names.refresh();
        else {
          showQuote('figure', results[selection], finish);
          sets.prices(results[selection]);
        }
        if ($('piece-dialog').open) showQuote('detail', results[selection], finish);
        Array.from(strip.children).forEach((tile, i) => {
          const { price, badge } = tileInfo(results[i]);
          tile.querySelector('small').textContent = price;
          tile.querySelector('mark')?.remove();
          if (badge) tile.append(el('mark', '', badge));
        });
      });
      drawSections();
      render();
      cart.restore();
      if (hasLegacyRoute()) focusHeading();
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
  window.addEventListener('hashchange', (event) => {
    if (!pieces) return;
    const previous = new URL(event.oldURL).hash;
    const menu = menus.get(sectionsById.get(page.sectionId)?.slug);
    const groupChange = menu && !page.pieceId &&
      (groupLink(menu, location.hash) || (!location.hash && groupLink(menu, previous)));
    if (page.sectionId && !groupChange && !hasLegacyRoute() && !previous.startsWith('#catalogo/')) return;
    search.value = '';
    render();
    if (location.hash.startsWith('#catalogo')) focusHeading();
  });
  load();
}
