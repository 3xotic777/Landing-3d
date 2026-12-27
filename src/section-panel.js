import { db, el, icon } from './shared.js';
import { sectionPath } from './catalog-paths.js';
import { collectionCopy } from './collections.js';
import { sectionPoster } from './catalog-media.js';
import { collectionPoster, pieceCount } from './section-poster.js';
import { sectionDefaults, sectionOrder, sectionOverrides } from './section-editor.js';
import './gallery.css';
import './siesta.css';
import './section-panel.css';

const $ = id => document.getElementById(id);

export function notifySections() {
  try { localStorage.setItem('capa:secciones', String(Date.now())); } catch { /* Private browsing */ }
}

export function sectionPanel({ button, editor, removeRow, refresh, message, explain }) {
  const list = $('section-list'), changes = $('order-changes'), order = $('section-order');
  let original = [], rows = [], pieces = [], dragging;

  function status(text) {
    const dirty = rows.some((s, i) => s !== original[i]);
    changes.hidden = !dirty;
    $('add-section').disabled = dirty;
    $('order-progress').textContent = text;
    for (const [i, item] of Array.from(list.children).entries()) {
      item.querySelector('.section-index').textContent = String(i + 1).padStart(2, '0');
      item.querySelector('.move-up').disabled = i === 0;
      item.querySelector('.move-down').disabled = i === rows.length - 1;
      for (const action of item.querySelectorAll('.section-actions button')) action.disabled = dirty;
    }
  }
  function move(row, target) {
    const index = rows.indexOf(row);
    if (order.disabled || index === target || target < 0 || target >= rows.length) return;
    const node = list.children[index];
    const sibling = list.children[target];
    rows.splice(index, 1);
    rows.splice(target, 0, row);
    if (target < index) sibling.before(node);
    else sibling.after(node);
    message('notice');
    status(row.name + ' · Posición ' + (target + 1) + ' de ' + rows.length);
    return node;
  }
  function arrow(row, step) {
    const up = step < 0;
    const control = button('', () => {
      const node = move(row, rows.indexOf(row) + step);
      if (!node) return;
      (control.disabled ? node.querySelector('.section-move:not(:disabled)') : control)?.focus({ preventScroll: true });
      node.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }, 'soft section-move ' + (up ? 'move-up' : 'move-down'));
    control.title = (up ? 'Subir ' : 'Bajar ') + row.name;
    control.setAttribute('aria-label', control.title);
    control.innerHTML = icon('down');
    return control;
  }
  function endDrag() {
    dragging = null;
    list.querySelector('.moving')?.classList.remove('moving');
    list.querySelectorAll('[data-drop]').forEach(node => delete node.dataset.drop);
  }
  function draggable(row, item) {
    const grip = el('span', 'section-grip');
    grip.draggable = true;
    grip.title = 'Arrastrar ' + row.name;
    grip.setAttribute('aria-hidden', 'true');
    grip.append(el('span', 'section-index'));
    grip.ondragstart = event => {
      if (order.disabled) return event.preventDefault();
      dragging = row;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', row.id);
      event.dataTransfer.setDragImage(item, 25, 30);
      item.classList.add('moving');
    };
    grip.ondragend = endDrag;
    item.ondragover = event => {
      if (!dragging || dragging === row) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      item.dataset.drop = rows.indexOf(dragging) < rows.indexOf(row) ? 'after' : 'before';
    };
    item.ondragleave = event => {
      if (!item.contains(event.relatedTarget)) delete item.dataset.drop;
    };
    item.ondrop = event => {
      if (!dragging) return;
      event.preventDefault();
      move(dragging, rows.indexOf(row));
      endDrag();
    };
    return grip;
  }
  function render() {
    rows = [...original];
    list.replaceChildren();
    for (const row of rows) {
      const items = pieces.filter(p => p.section_id === row.id);
      const { src, panorama, caption, art } = sectionPoster(row, items);
      const item = el('li', 'section-row');
      const photo = el('div', 'collection-poster section-thumb');
      photo.dataset.art = art;
      if (src) {
        const image = el('img');
        image.src = panorama?.src || src;
        image.alt = '';
        image.draggable = false;
        image.loading = 'lazy';
        photo.append(image);
      }
      const title = el('div', 'section-label');
      title.append(el('strong', '', collectionCopy(row).card),
        el('small', '', [pieceCount(items.length), caption].filter(Boolean).join(' · ')));
      const arrows = el('div', 'section-arrows');
      arrows.append(arrow(row, -1), arrow(row, 1));
      const actions = el('div', 'section-actions');
      const edit = button('Editar', () => editor('section', row));
      edit.setAttribute('aria-label', 'Editar ' + row.name);
      actions.append(edit);
      if (!items.length) actions.append(button('Eliminar', () => removeRow('section', row), 'soft danger'));
      item.append(draggable(row, item), photo, title, arrows, actions);
      list.append(item);
    }
    status('');
    if (!rows.length) list.append(el('li', 'empty', 'Crea una sección para organizar las piezas.'));
  }

  $('reset-order').onclick = render;
  $('save-order').onclick = async () => {
    if (order.disabled || changes.hidden) return;
    order.disabled = true;
    $('order-progress').textContent = 'Guardando…';
    message('notice');
    let saved = false;
    try {
      const { error } = await db.rpc('reorder_catalog_sections', sectionOrder(rows));
      if (error) throw error;
      saved = true;
      notifySections();
      await refresh();
      message('notice', 'Nuevo orden publicado en la tienda.');
    } catch (error) {
      if (saved) {
        changes.hidden = true;
        $('add-section').disabled = false;
      } else if (error.code === '40001') await refresh().catch(() => {});
      if (!changes.hidden) $('order-progress').textContent = 'Orden pendiente';
      message('notice', saved ? 'Orden publicado. Recarga el panel para actualizar la lista.' :
        error.code === '40001' ? 'Alguien cambió las secciones. Revisa el orden actual y vuelve a intentarlo.' :
          explain(error), true);
    } finally {
      order.disabled = false;
    }
  };
  window.addEventListener('beforeunload', event => {
    if (!changes.hidden) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return {
    leave() {
      if (changes.hidden) return true;
      if (order.disabled || !confirm('¿Salir y descartar el cambio de orden?')) return false;
      render();
      return true;
    },
    update(data) {
      original = data.sections;
      pieces = data.pieces;
      render();
    },
  };
}

export function sectionForm({ row, pieces, name, message, allowed }) {
  const fields = $('edit-fields');
  fields.append($('section-template').content.cloneNode(true));
  const settings = $('section-settings');
  settings.hidden = !row;
  (row ? settings : $('section-identity')).append(name.parentElement);
  const input = key => fields.querySelector('[name="' + key + '"]');
  const cover = $('section-cover'), file = $('cover-file');
  const original = row || { name: 'Nueva sección' };
  const saved = 'saved', local = 'local';
  let defaults = {}, previewUrl, upload;
  const link = $('section-link');
  if (row) {
    const open = el('a', '', 'Ver colección en la tienda ↗');
    open.href = sectionPath(row);
    open.target = '_blank';
    open.rel = 'noopener';
    link.append(open);
  } else link.textContent = 'Puedes elegir una pieza de portada cuando la agregues a la sección.';
  cover.add(new Option('Portada automática', ''));
  if (row?.cover_path) cover.add(new Option('Imagen subida actualmente', saved));
  if (pieces.length) {
    const group = el('optgroup');
    group.label = 'Piezas de esta colección';
    for (const p of pieces) group.append(new Option(p.title, p.id));
    cover.append(group);
  }
  cover.value = row?.cover_path ? saved : row?.cover_piece_id || '';

  function release() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    upload = previewUrl = null;
    cover.querySelector('[value="local"]')?.remove();
  }
  function source() {
    return {
      cover_path: cover.value === saved ? row.cover_path : null,
      cover_piece_id: cover.value && ![saved, local].includes(cover.value) ? cover.value : null,
    };
  }
  function values() {
    const entries = Object.keys(defaults).map(key => [key, input(key).value]);
    return { ...sectionOverrides(Object.fromEntries(entries), defaults), ...source() };
  }
  function preview() {
    const next = { ...original, ...values(), name: name.value.trim() || original.name };
    const card = collectionPoster(next, pieces, { previewSrc: cover.value === local && previewUrl });
    card.removeAttribute('href');
    $('section-preview').replaceChildren(card);
  }
  function fill(overrides) {
    defaults = sectionDefaults(original, pieces, source(), cover.value === local && previewUrl);
    for (const [key, fallback] of Object.entries(defaults)) {
      const control = input(key);
      control.value = overrides?.[key] || (row ? fallback : '');
      control.placeholder = fallback || 'Opcional';
    }
    preview();
  }
  const keepOverrides = () => {
    message('edit-error');
    fill(values());
  };
  cover.onchange = keepOverrides;
  fields.oninput = event => {
    if (event.target === name && !row) {
      original.name = name.value.trim() || 'Nueva sección';
      fill(values());
    } else if (['card_title', 'card_caption', 'cover_alt'].includes(event.target.name)) preview();
  };
  $('choose-cover').onclick = () => file.click();
  file.onchange = () => {
    const chosen = file.files[0];
    file.value = '';
    if (!chosen) return;
    message('edit-error');
    if (!allowed[chosen.type] || !chosen.size || chosen.size > 8388608) {
      message('edit-error', 'Elige una imagen JPG, PNG, WebP o AVIF de hasta 8 MB.', true);
      return;
    }
    release();
    upload = chosen;
    previewUrl = URL.createObjectURL(chosen);
    cover.add(new Option('Nueva imagen · ' + chosen.name, local));
    cover.value = local;
    keepOverrides();
  };
  $('reset-section').onclick = () => {
    release();
    cover.value = '';
    message('edit-error');
    fill();
  };
  fill(row);
  return {
    values, release,
    get file() { return cover.value === local ? upload : null; },
    get previewUrl() { return previewUrl; },
  };
}
