import { db, el } from './shared.js';
import { catalogSearch } from './collections.js';
import { coverImage } from './catalog-media.js';
import { formatCOP } from './finishes.js';
import { maxPrice, priceFor, promotionStatus, saleDate, saleLabel, shopDay } from './pricing.js';
import { parseCOP, previewSale, priceChanges, priceOptions } from './price-editor.js';
import './price-panel.css';

const $ = id => document.getElementById(id);
const number = value => value == null ? '' : value.toLocaleString('es-CO');
const money = price => price ? '$' + number(price) : 'A cotizar';
const count = n => n + (n === 1 ? ' pieza' : ' piezas');
const byName = (a, b) => (a.name || a.title).localeCompare(b.name || b.title, 'es-CO');
const variantNames = { all: 'Todas las opciones', physical: 'Solo piezas impresas',
  single: 'Un color o blanco', design: 'Diseño o pintura', digital: 'Archivo 3D' };
const statusNames = { active: 'Activa', scheduled: 'Programada', paused: 'Pausada', expired: 'Finalizada' };
const range = 'Escribe un valor en pesos enteros entre $1 y ' + money(maxPrice) + '.';

function product(piece, section) {
  const block = el('div', 'row-title');
  const image = el('img');
  image.alt = '';
  image.loading = 'lazy';
  image.src = coverImage(piece);
  const text = el('div');
  text.append(el('strong', '', piece.title), el('small', '', section.name));
  block.append(image, text);
  return block;
}

function priceDisplay(option, showOriginal = false) {
  const value = el('span', 'rate-money');
  if (option?.promotion) {
    value.classList.add('on-sale');
    if (showOriginal) value.append(el('s', '', money(option.regularPrice)));
    else value.append(el('small', '', saleLabel(option.promotion)));
  }
  value.append(el('b', '', option ? money(option.unitPrice) : '—'));
  return value;
}

function modalStatus(dialog, text = '', error = false) {
  const note = dialog.querySelector('.message');
  note.classList.toggle('error', error);
  note.textContent = text;
  if (error) note.scrollIntoView({ block: 'nearest' });
}

export function pricePanel({ refresh, message, explain, button, conflict }) {
  let sections = [], rows = [], promos = [], view, busy = false;
  const rates = $('rate-dialog'), sale = $('promo-dialog');
  const filter = $('rate-section'), search = $('rate-search'), type = $('rate-type');
  const rateForm = $('rate-form'), promoForm = $('promo-form');
  const scope = $('promo-scope'), target = $('promo-target'), variant = $('promo-variant');
  const mode = $('promo-type'), value = $('promo-value'), start = $('promo-start'), end = $('promo-end');
  const enabled = $('promo-enabled'), preview = $('promo-preview');
  let editingPiece, editingPromo, noticeTimer;
  for (const dialog of [rates, sale]) {
    dialog.querySelectorAll('[data-close]').forEach(node => node.onclick = () => { if (!busy) dialog.close(); });
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.onclose = () => document.body.classList.remove('modal-open');
  }

  function show(dialog) {
    modalStatus(dialog);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add('modal-open');
  }

  async function save(query, success, dialog) {
    if (busy) return;
    busy = true;
    const controls = dialog?.querySelectorAll('fieldset, .editor-actions button, [data-close]');
    controls?.forEach(node => node.disabled = true);
    if (dialog) modalStatus(dialog, 'Guardando…');
    clearTimeout(noticeTimer);
    message('notice');
    let saved = false;
    try {
      const { data, error } = await query.select('id');
      if (error) throw error;
      if (!data.length) throw conflict();
      saved = true;
      try { localStorage.setItem('capa:precios', String(Date.now())); } catch { /* Private browsing */ }
      dialog?.close();
      await refresh();
      message('notice', success);
      if (dialog === sale && view === 'prices') {
        const link = el('a', '', 'Ver promociones');
        link.href = '#promociones';
        $('notice').append(' ', link);
      }
      noticeTimer = setTimeout(() => {
        if ($('notice').textContent.startsWith(success)) message('notice');
      }, 6500);
    } catch (err) {
      if (err.code === 'conflict') {
        dialog?.close();
        await refresh().catch(() => {});
      }
      const note = saved ? 'Se guardó el cambio. Recarga el panel para ver los datos actuales.'
        : err.code === '23503' ? 'La pieza o la colección ya no está disponible. Recarga el panel.' : explain(err);
      if (dialog?.open) modalStatus(dialog, note, true);
      else message('notice', note, true);
    } finally {
      controls?.forEach(node => node.disabled = false);
      busy = false;
    }
  }

  function renderRates() {
    const matches = catalogSearch(search.value);
    const fragment = document.createDocumentFragment();
    for (const { piece, options, section } of rows) {
      if (filter.value && filter.value !== section.id || !matches(piece, section)) continue;
      if (type.value === 'discount' && !options.some(o => o.promotion)) continue;
      if (type.value === 'edited' && !options.some(o => o.regularPrice !== o.originalPrice)) continue;
      if (type.value === 'quote' && !options.some(o => !o.regularPrice)) continue;
      const line = el('article', 'rate-line');
      line.append(product(piece, section));
      for (const key of ['single', 'design', 'digital']) {
        const option = options.find(o => o.key === key);
        const cell = el('div', 'rate-cell');
        cell.setAttribute('role', 'group');
        cell.setAttribute('aria-label', option?.name || variantNames[key]);
        cell.append(el('span', 'rate-key', option?.name || variantNames[key]), priceDisplay(option, true));
        if (!option) cell.classList.add('missing-option');
        line.append(cell);
      }
      const actions = el('div', 'row-actions');
      const editButton = button('Editar', () => edit(piece));
      editButton.setAttribute('aria-label', 'Editar precios de ' + piece.title);
      actions.append(editButton);
      if (options.some(o => o.regularPrice)) {
        const promo = button('Promoción', () => promotion(null, piece), 'soft quick-promo');
        promo.setAttribute('aria-label', 'Crear promoción para ' + piece.title);
        actions.append(promo);
      }
      line.append(actions);
      fragment.append(line);
    }
    const length = fragment.childElementCount;
    $('rate-count').textContent = count(length);
    if (!length) fragment.append(el('p', 'empty', 'No encontramos piezas. Prueba otro nombre o cambia los filtros.'));
    $('rate-list').replaceChildren(fragment);
  }
  search.oninput = filter.onchange = type.onchange = renderRates;

  function readRates() {
    const inputs = Object.fromEntries(editingPiece.options.map(o => [o.key, $('price-' + o.key).value]));
    return priceChanges(editingPiece.options, inputs);
  }
  function updateRates() {
    const { piece, options } = editingPiece;
    modalStatus(rates);
    for (const option of options) {
      const input = $('price-' + option.key);
      const base = parseCOP(input.value);
      const invalid = Number.isNaN(base);
      input.setAttribute('aria-invalid', String(invalid));
      const next = { ...piece, ['price_' + option.key]: base };
      const price = priceFor(next, option.key, option.originalPrice);
      $('display-' + option.key).replaceChildren(invalid ? '—' : priceDisplay(price));
    }
    const changes = readRates();
    rateForm.querySelector('[type=submit]').disabled = changes != null && !Object.keys(changes).length;
  }
  function edit(piece) {
    if (busy) return;
    editingPiece = rows.find(row => row.piece.id === piece.id);
    const { section, options } = editingPiece;
    $('rate-product').replaceChildren(product(piece, section));
    $('rate-fields').replaceChildren();
    for (const option of options) {
      const line = el('div', 'rate-entry');
      const label = el('label', '', option.name);
      const field = el('div', 'rate-input');
      const input = el('input');
      label.htmlFor = input.id = 'price-' + option.key;
      input.inputMode = 'numeric';
      input.autocomplete = 'off';
      input.maxLength = 18;
      input.value = number(option.regularPrice);
      input.placeholder = number(option.originalPrice) || 'A cotizar';
      input.onblur = () => {
        const price = parseCOP(input.value);
        if (price) input.value = number(price);
      };
      input.onfocus = () => input.select();
      field.append(el('span', '', '$'), input);
      const shown = el('output');
      shown.id = 'display-' + option.key;
      shown.setAttribute('for', input.id);
      line.append(label, field, shown);
      $('rate-fields').append(line);
    }
    $('reset-rates').onclick = () => {
      for (const option of options) $('price-' + option.key).value = number(option.originalPrice);
      updateRates();
    };
    updateRates();
    show(rates);
    $('price-single').focus();
  }
  rateForm.oninput = updateRates;
  rateForm.onsubmit = event => {
    event.preventDefault();
    const changes = readRates();
    if (!changes) return modalStatus(rates, range, true);
    if (!Object.keys(changes).length) return;
    const { piece } = editingPiece;
    const query = db.from('catalog_pieces').update(changes).eq('id', piece.id).eq('revision', piece.revision);
    save(query, 'Precios guardados para ' + piece.title + '.', rates);
  };

  const promoTitle = p => p.piece_id ? rows.find(r => r.piece.id === p.piece_id)?.piece.title :
    p.section_id ? sections.find(s => s.id === p.section_id)?.name : 'Todo el catálogo';
  const promoTable = () => db.from('catalog_promotions');
  const matchRevision = (query, row) => query.eq('id', row.id).eq('revision', row.revision);
  function renderPromos() {
    const list = $('promo-list');
    list.replaceChildren();
    if (!promos.length) {
      const empty = el('div', 'promo-empty');
      empty.append(el('strong', '', 'Aún no hay promociones'),
        el('p', '', 'Crea un descuento para una pieza, una colección o todo el catálogo. Podrás revisar los precios antes de publicarlo.'));
      list.append(empty);
    }
    const order = Object.keys(statusNames);
    const priority = p => order.indexOf(promotionStatus(p));
    for (const p of [...promos].sort((a, b) => priority(a) - priority(b))) {
      const line = el('article', 'admin-row sale-row');
      const heading = el('div', 'sale-title');
      const status = promotionStatus(p);
      const label = p.percent_off ? saleLabel(p) : money(p.sale_price);
      const dates = saleDate(p.starts_on) + (p.ends_on ? ' – ' + saleDate(p.ends_on) : ' · Sin fecha final');
      const name = promoTitle(p);
      heading.append(el('strong', '', name), el('span', 'sale-status ' + status, statusNames[status]),
        el('small', '', variantNames[p.variant] + ' · ' + dates));
      const actions = el('div', 'row-actions');
      actions.append(button('Editar', () => promotion(p)));
      if (status !== 'expired') actions.append(button(p.enabled ? 'Pausar' : 'Reanudar', () => {
        if (busy) return;
        const query = matchRevision(promoTable().update({ enabled: !p.enabled }), p);
        save(query, p.enabled ? 'Promoción pausada.' : 'Promoción habilitada para las fechas elegidas.');
      }));
      actions.append(button('Eliminar', () => {
        if (busy || !confirm('¿Eliminar la promoción de ' + label + ' para «' + name + '»? Se conservarán los precios base.')) return;
        save(matchRevision(promoTable().delete(), p), 'Promoción eliminada.');
      }, 'soft danger'));
      line.append(el('b', 'sale-ticket', label), heading, actions);
      list.append(line);
    }
  }

  function fillTargets(selected = '') {
    const section = scope.value === 'section';
    const noTarget = scope.value === 'store';
    $('promo-target-label').hidden = target.disabled = noTarget;
    $('promo-target-label').firstElementChild.textContent = section ? 'Colección' : 'Pieza';
    target.replaceChildren(new Option(section ? 'Elige una colección' : 'Elige una pieza', ''));
    if (!noTarget) {
      for (const s of sections) {
        if (section) target.add(new Option(s.name, s.id));
        else {
          const group = el('optgroup');
          group.label = s.name;
          for (const row of rows) if (row.section.id === s.id)
            group.append(new Option(row.piece.title, row.piece.id));
          if (group.children.length) target.append(group);
        }
      }
    }
    target.value = selected;
    mode.options[1].disabled = scope.value !== 'piece';
    if (mode.options[1].disabled && mode.value === 'fixed') {
      mode.value = 'percent';
      value.value = '';
    }
  }
  function fillVariants(selected = '') {
    const fixed = mode.value === 'fixed';
    const row = scope.value === 'piece' && rows.find(r => r.piece.id === target.value);
    const group = row ? [row] : scope.value === 'section' && target.value
      ? rows.filter(r => r.section.id === target.value) : rows;
    const available = new Set(group.flatMap(r => r.options.filter(o => o.regularPrice).map(o => o.key)));
    const keys = Object.keys(variantNames).filter(key => {
      if (fixed && ['all', 'physical'].includes(key)) return false;
      if (key === 'all') return true;
      if (key === 'physical') return available.has('single') || available.has('design');
      return available.has(key);
    });
    variant.replaceChildren();
    for (const key of keys) {
      const label = row && row.options.find(o => o.key === key)?.name;
      variant.add(new Option(label || variantNames[key], key));
    }
    if (keys.includes(selected)) variant.value = selected;
    $('promo-value-label').textContent = fixed ? 'Precio final (COP)' : 'Descuento (%)';
    value.placeholder = fixed ? 'Ej. 99.900' : 'Ej. 15';
  }
  function promotion(row = null, piece = null) {
    if (busy) return;
    editingPromo = row;
    promoForm.reset();
    $('promo-heading').textContent = row ? 'Editar promoción' : 'Nueva promoción';
    scope.value = !row || row.piece_id ? 'piece' : row.section_id ? 'section' : 'store';
    mode.value = row?.sale_price ? 'fixed' : 'percent';
    fillTargets(piece?.id || row?.section_id || row?.piece_id || '');
    fillVariants(row?.variant);
    start.value = row?.starts_on || shopDay();
    end.value = row?.ends_on || '';
    enabled.checked = row?.enabled ?? true;
    value.value = number(row?.percent_off ?? row?.sale_price);
    show(sale);
    updatePromo();
    (piece ? value : scope).focus();
  }

  function draftPromo() {
    const fixed = mode.value === 'fixed';
    const amount = fixed ? parseCOP(value.value) :
      /^\d{1,2}$/.test(value.value.trim()) ? Number(value.value.trim()) : null;
    const problem = error => ({ error });
    if (scope.value !== 'store' && !target.value)
      return problem('Elige ' + (scope.value === 'piece' ? 'una pieza' : 'una colección') + ' para ver la promoción.');
    if (!variant.value) return problem('Asigna un precio base a la pieza antes de crear una promoción.');
    if (fixed && !value.value.trim()) return problem('Escribe el precio final para revisar la oferta.');
    if (!amount) return problem(fixed ? range : 'Elige un descuento del 1 al 99 % en números enteros.');
    if (!start.value || start.value.length !== 10 || end.value.length > 10 ||
        !start.validity.valid || !end.validity.valid)
      return problem('Revisa las fechas de la promoción.');
    if (end.value && end.value < start.value)
      return problem('El último día debe ser igual o posterior al inicio.');
    if (end.value && end.value < shopDay() && enabled.checked)
      return problem('La promoción ya terminó. Elige una nueva fecha final.');
    const draft = {
      piece_id: scope.value === 'piece' ? target.value : null,
      section_id: scope.value === 'section' ? target.value : null,
      variant: variant.value, percent_off: fixed ? null : amount, sale_price: fixed ? amount : null,
      starts_on: start.value, ends_on: end.value || null, enabled: enabled.checked,
    };
    const summary = previewSale(rows, { ...draft, id: editingPromo?.id });
    if (!summary.matched) return problem('No hay precios para esta opción. Cambia la selección o asigna un precio base.');
    if (fixed && amount >= summary.examples[0].regularPrice)
      return problem('El precio final debe ser menor que ' + money(summary.examples[0].regularPrice) + '.');
    return { draft, summary };
  }
  function updatePromo() {
    modalStatus(sale);
    const { error, draft, summary } = draftPromo();
    const submit = promoForm.querySelector('[type=submit]');
    submit.textContent = !enabled.checked ? 'Guardar en pausa' : start.value > shopDay()
      ? 'Programar promoción' : editingPromo ? 'Guardar cambios' : 'Publicar promoción';
    preview.replaceChildren();
    if (error) {
      preview.append(el('p', 'preview-help', error));
      return;
    }
    const label = count(summary.pieces) + ' · ' + summary.matched + (summary.matched === 1 ? ' opción' : ' opciones');
    const summaryLine = el('div', 'promo-summary');
    summaryLine.append(el('strong', '', draft.enabled ? 'Vista previa' : 'Al habilitarla'), el('span', '', label));
    preview.append(summaryLine);
    for (const example of summary.examples) {
      const line = el('div', 'promo-example');
      const title = draft.piece_id ? example.name : example.piece.title + ' · ' + example.name;
      line.append(el('span', '', title), priceDisplay(example, true));
      preview.append(line);
    }
    if (summary.better) preview.append(el('p', 'preview-warning',
      'Hay ofertas iguales o mejores en ' + summary.better + (summary.better === 1 ? ' opción.' : ' opciones.') +
      ' Se conservará el precio más bajo.'));
    if (summary.matched > summary.examples.length)
      preview.append(el('p', 'preview-footnote', 'Se muestran 3 ejemplos del ' + saleDate(summary.day) + '.'));
  }
  $('add-promo').onclick = $('add-price-promo').onclick = () => promotion();
  promoForm.oninput = event => {
    if (event.target === scope) fillTargets();
    if (event.target === mode) value.value = '';
    if ([mode, target, scope].includes(event.target)) fillVariants(variant.value);
    updatePromo();
  };
  promoForm.onsubmit = event => {
    event.preventDefault();
    if (busy) return;
    const { error, draft, summary } = draftPromo();
    if (error) return modalStatus(sale, error, true);
    if (!draft.piece_id && draft.enabled && !confirm(
      '¿Aplicar la promoción a ' + count(summary.pieces) + ' de «' + promoTitle(draft) + '»?')) return;
    const query = editingPromo
      ? matchRevision(promoTable().update(draft), editingPromo)
      : promoTable().insert(draft);
    const state = !draft.enabled ? 'guardada en pausa' : draft.starts_on > shopDay() ? 'programada' : 'publicada';
    save(query, 'Promoción ' + state + ' para ' + promoTitle(draft) + '.', sale);
  };

  function open(name) {
    view = name;
    if (view === 'prices') renderRates();
    if (view === 'promotions') renderPromos();
  }
  function update(data) {
    sections = [...data.sections].sort(byName);
    rows = [...data.pieces].sort(byName).map(piece => ({
      piece, section: sections.find(s => s.id === piece.section_id), options: priceOptions(piece),
    }));
    promos = data.promotions;
    const current = filter.value;
    filter.replaceChildren(new Option('Toda la tienda', ''));
    for (const section of sections) filter.add(new Option(section.name, section.id));
    if (sections.some(s => s.id === current)) filter.value = current;
    open(view);
  }
  return { open, update, edit };
}
