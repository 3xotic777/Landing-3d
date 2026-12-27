import { modelBucket, isStoredModel, inspectGlb } from './glb.js';
import { db, catalog, el, icons, imageUrl } from './shared.js';
import { orderPanel } from './order-panel.js';
import { reviewPanel } from './review-panel.js';
import './admin.css';
import { pricePanel } from './price-panel.js';
import { sectionForm, sectionPanel, notifySections } from './section-panel.js';
icons();
const $ = (id) => document.getElementById(id);
const orders = orderPanel();
let sections = [],
  pieces = [],
  editing,
  sectionEdit,
  photoRows = [],
  busy = false,
  sessionUser;
const dlg = $('edit-dialog');
function message(id, text = '', error = false) {
  const node = $(id);
  node.textContent = text;
  node.classList.toggle('error', error);
}
function explain(err) {
  if (err?.code === '23503')
    return 'Esta sección contiene piezas. Muévelas o elimínalas antes de borrar la sección.';
  if (err?.code === '23505') return 'Ya existe una sección con ese nombre.';
  if (err?.code === '23514') return 'Comprueba los precios, el descuento y las fechas.';
  if (err?.code === '42501')
    return 'Tu cuenta no tiene permiso para realizar este cambio.';
  if (err?.code === 'conflict' || err?.code === '40001')
    return 'Estos datos cambiaron. Vuelve a abrir el editor para ver la versión actual.';
  if (err?.code === 'invalid_credentials')
    return 'Revisa el correo y la contraseña.';
  if (err?.code === 'same_password')
    return 'Escribe una contraseña distinta a la actual.';
  if (err?.code === 'weak_password')
    return 'Elige una contraseña más larga que combine letras y números.';
  if (err?.code === 'validation') return err.message;
  return 'No se pudo completar la operación. Comprueba tu conexión y vuelve a intentarlo.';
}
const invalid = (message) =>
  Object.assign(new Error(message), { code: 'validation' });
const conflict = () =>
  Object.assign(new Error('conflict'), { code: 'conflict' });
const button = (label, fn, cls = 'soft') => {
  const b = el('button', cls, label);
  b.type = 'button';
  b.onclick = fn;
  return b;
};
const pricing = pricePanel({ refresh, message, explain, button, conflict });
const reviews = reviewPanel({ button, explain, conflict });
const collections = sectionPanel({ button, editor, removeRow, refresh, message, explain });
const routes = { prices: 'precios', promotions: 'promociones', sections: 'secciones', orders: 'pedidos', reviews: 'resenas' };
const currentTab = () => Object.keys(routes).find(key => '#' + routes[key] === location.hash) || 'pieces';
function tab(name) {
  for (const key of ['pieces', 'prices', 'promotions', 'sections', 'orders', 'reviews', 'account'])
    $(key).hidden = key !== name;
  document
    .querySelectorAll('[data-tab]')
    .forEach((n) =>
      n.setAttribute('aria-pressed', String(n.dataset.tab === name)),
    );
  message('notice');
  pricing.open(name);
  if (name === 'orders') orders.open();
  else orders.clear();
  if (name === 'reviews') reviews.open(pieces);
  else reviews.clear();
}
document
  .querySelectorAll('[data-tab]')
  .forEach((n) => (n.onclick = () => {
    const name = n.dataset.tab;
    if (name !== 'sections' && !collections.leave()) return;
    const url = new URL(location.href);
    url.hash = routes[name] || '';
    history.replaceState(history.state, '', url);
    tab(name);
  }));
window.addEventListener('hashchange', () => {
  if (currentTab() !== 'sections' && !collections.leave()) {
    history.replaceState(history.state, '', '#secciones');
    return;
  }
  if (!$('workspace').hidden) tab(currentTab());
});
function listPieces() {
  const container = $('piece-list');
  container.replaceChildren();
  if (!pieces.length) {
    container.append(el('p', 'empty', 'Crea la primera pieza del catálogo.'));
    return;
  }
  for (const row of pieces) {
    const div = el('div', 'admin-row'),
      info = el('div', 'row-title'),
      group = el('div'),
      actions = el('div', 'row-actions');
    const img = el('img');
    img.src = imageUrl(row.images[0]);
    img.alt = '';
    img.loading = 'lazy';
    group.append(
      el('strong', '', row.title),
      el('small', '', sections.find((s) => s.id === row.section_id)?.name),
    );
    info.append(img, group);
    actions.append(
      button('Precios', () => pricing.edit(row)),
      button('Editar', () => editor('piece', row)),
      button('Eliminar', () => removeRow('piece', row), 'soft danger'),
    );
    div.append(info, actions);
    container.append(div);
  }
}
async function refresh() {
  const data = await catalog();
  ({ sections, pieces } = data);
  pricing.update(data);
  listPieces();
  collections.update(data);
}
async function entry() {
  $('initial').hidden = false;
  $('login-box').hidden = true;
  $('workspace').hidden = true;
  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    sessionUser = data.session?.user;
    if (!sessionUser) {
      $('login-box').hidden = false;
      return;
    }
    const result = await db
      .from('catalog_editors')
      .select('user_id')
      .eq('user_id', sessionUser.id)
      .maybeSingle();
    if (result.error) throw result.error;
    if (!result.data) {
      await db.auth.signOut({ scope: 'local' });
      $('login-box').hidden = false;
      message(
        'login-message',
        'Esta cuenta no está autorizada para editar el catálogo.',
        true,
      );
      return;
    }
    await refresh();
    $('account-email').textContent = sessionUser.email;
    $('workspace').hidden = false;
    tab(currentTab());
    if (currentTab() !== 'reviews') void reviews.refreshBadge();
  } catch (err) {
    $('login-box').hidden = false;
    message('login-message', explain(err), true);
  } finally {
    $('initial').hidden = true;
  }
}
$('login-form').onsubmit = async (event) => {
  event.preventDefault();
  const b = event.submitter;
  b.disabled = true;
  message('login-message');
  try {
    const { error } = await db.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value,
    });
    if (error) throw error;
    $('password').value = '';
    await entry();
  } catch (err) {
    message('login-message', explain(err), true);
  } finally {
    b.disabled = false;
  }
};
$('logout').onclick = async () => {
  if (!collections.leave()) return;
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error) {
    message('notice', explain(error), true);
    return;
  }
  tab('pieces');
  await entry();
};
$('account-form').onsubmit = async (event) => {
  event.preventDefault();
  if ($('new-password').value !== $('repeat-password').value) {
    message('notice', 'Las dos contraseñas deben coincidir.', true);
    return;
  }
  const b = event.submitter;
  b.disabled = true;
  try {
    const { error } = await db.auth.updateUser({
      password: $('new-password').value,
    });
    if (error) throw error;
    $('account-form').reset();
    message('notice', 'Contraseña actualizada.');
  } catch (err) {
    message('notice', explain(err), true);
  } finally {
    b.disabled = false;
  }
};
function field(key, label, tag = 'input', value = '') {
  const wrap = el('label', '', label),
    input = el(tag);
  input.id = 'f-' + key;
  input.name = key;
  input.value = value ?? '';
  wrap.append(input);
  $('edit-fields').append(wrap);
  return input;
}
function clearPhotos() {
  for (const row of photoRows)
    if (row.preview) URL.revokeObjectURL(row.preview);
  photoRows = [];
}
function redrawPhotos() {
  const group = $('admin-photos');
  group.replaceChildren();
  photoRows.forEach((row, i) => {
    const r = el('div', 'photo-row'),
      img = el('img');
    img.src = row.preview || imageUrl(row.path);
    img.alt = '';
    r.append(
      img,
      el('span', 'photo-index', i === 0 ? 'Portada' : 'Foto ' + (i + 1)),
    );
    if (i > 0)
      r.append(
        button('Usar de portada', () => {
          photoRows.splice(i, 1);
          photoRows.unshift(row);
          redrawPhotos();
        }),
      );
    r.append(
      button(
        'Quitar',
        () => {
          if (row.preview) URL.revokeObjectURL(row.preview);
          photoRows.splice(i, 1);
          redrawPhotos();
        },
        'soft danger',
      ),
    );
    group.append(r);
  });
}
function editor(kind, row = null) {
  if (busy) return;
  if (kind === 'piece' && !sections.length) {
    message('notice', 'Crea una sección antes de añadir una pieza.', true);
    return;
  }
  clearPhotos();
  editing = { kind, row, id: row?.id || crypto.randomUUID() };
  dlg.classList.toggle('section-dialog', kind === 'section');
  $('edit-fields').replaceChildren();
  message('edit-error');
  $('edit-heading').textContent = row
    ? kind === 'piece'
      ? 'Editar pieza'
      : 'Editar ' + row.name
    : kind === 'piece'
      ? 'Nueva pieza'
      : 'Nueva sección';
  const name = field(
    'name',
    kind === 'piece' ? 'Título de la pieza' : 'Nombre de la sección',
    'input',
    row?.title || row?.name,
  );
  name.required = true;
  name.maxLength = kind === 'piece' ? 110 : 70;
  if (kind === 'section') {
    sectionEdit = sectionForm({
      row, name, message, allowed,
      pieces: pieces.filter(p => p.section_id === row?.id),
    });
  } else {
    const select = field('section', 'Sección', 'select');
    for (const s of sections) select.add(new Option(s.name, s.id));
    select.value = row?.section_id ?? sections[0].id;
    const description = field(
      'description',
      'Descripción',
      'textarea',
      row?.description,
    );
    description.rows = 3;
    description.maxLength = 1600;
    field(
      'credit',
      'Autor o fuente (opcional)',
      'input',
      row?.credit,
    ).maxLength = 180;
    const source = field(
      'source',
      'Enlace del modelo en Tripo (opcional)',
      'input',
      row?.source_url,
    );
    source.type = 'url';
    source.placeholder = 'https://studio.tripo3d.ai/…';
    const modelUpload = field('model', 'Modelo 3D en GLB (opcional)', 'input');
    modelUpload.type = 'file';
    modelUpload.accept = '.glb,model/gltf-binary';
    $('edit-fields').append(
      el(
        'p',
        'hint',
        'Exporta un GLB de Tripo con las texturas incrustadas. Hasta 25 MB.',
      ),
    );
    if (row?.model) {
      const option = field('keepmodel', 'Vista 3D actual', 'select');
      option.add(new Option('Conservar modelo', 'keep'));
      option.add(new Option('Quitar modelo', 'remove'));
    }
    photoRows = (row?.images || []).map((path) => ({ path }));
    const gallery = el('div', 'admin-photos');
    gallery.id = 'admin-photos';
    $('edit-fields').append(gallery);
    redrawPhotos();
    const uploads = field('uploads', 'Añadir imágenes', 'input');
    uploads.type = 'file';
    uploads.accept = 'image/jpeg,image/png,image/webp,image/avif';
    uploads.multiple = true;
    $('edit-fields').append(
      el(
        'p',
        'hint',
        'Hasta 12 fotos por pieza y 8 MB por foto. La primera es la portada.',
      ),
    );
    uploads.onchange = () => {
      const files = [...uploads.files];
      uploads.value = '';
      message('edit-error');
      if (files.length + photoRows.length > 12) {
        message(
          'edit-error',
          'Puedes guardar hasta 12 imágenes por pieza.',
          true,
        );
        return;
      }
      for (const f of files) {
        if (!allowed[f.type] || f.size > 8388608 || !f.size) {
          message(
            'edit-error',
            'Usa archivos JPG, PNG, WebP o AVIF de hasta 8 MB.',
            true,
          );
          return;
        }
      }
      for (const file of files)
        photoRows.push({ file, preview: URL.createObjectURL(file) });
      redrawPhotos();
    };
    const pos = field('position', 'Orden en el catálogo', 'input', row?.position ?? 100);
    pos.type = 'number';
    pos.required = true;
    pos.min = '0';
    pos.max = '99999';
  }
  dlg.showModal();
  dlg.scrollTop = 0;
  $('edit-fields').scrollTop = 0;
  document.body.classList.add('modal-open');
  (kind === 'section' && row ? $('edit-fields').querySelector('[name=card_title]') : name).focus({ preventScroll: true });
}
const allowed = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
async function uploadPhoto(file, uploaded) {
  const path = 'uploads/' + crypto.randomUUID() + '.' + allowed[file.type];
  uploaded.push(path);
  const { error } = await db.storage.from('catalogo').upload(path, file, {
    contentType: file.type, cacheControl: '31536000',
  });
  if (error) throw error;
  return path;
}
async function clean(paths) {
  const stored = paths.filter(isStoredModel);
  if (stored.length) {
    const { data, error } = await db
      .from('catalog_pieces')
      .select('model')
      .in('model', stored);
    if (error) return false;
    const used = new Set(data.map((r) => r.model)),
      unused = stored.filter((path) => !used.has(path));
    if (
      unused.length &&
      (await db.storage.from(modelBucket).remove(unused)).error
    )
      return false;
  }
  // A repeated save or shared photo must keep any object still in use.
  const candidates = [
    ...new Set(paths.filter((p) => p?.startsWith('uploads/'))),
  ];
  if (!candidates.length) return true;
  const [photos, covers] = await Promise.all([
    db.from('catalog_pieces').select('images').overlaps('images', candidates),
    db.from('catalog_sections').select('cover_path').in('cover_path', candidates),
  ]);
  if (photos.error || covers.error) return false;
  const referenced = new Set([...photos.data.flatMap(p => p.images), ...covers.data.map(s => s.cover_path)]),
    unused = candidates.filter((p) => !referenced.has(p));
  if (!unused.length) return true;
  return !(await db.storage.from('catalogo').remove(unused)).error;
}
async function removeRow(kind, row) {
  if (busy) return;
  if (kind === 'section' && pieces.some((p) => p.section_id === row.id)) {
    message(
      'notice',
      'Mueve o elimina las piezas de esta sección antes de borrarla.',
      true,
    );
    return;
  }
  if (!confirm('¿Eliminar «' + (row.title || row.name) + '» del catálogo?'))
    return;
  busy = true;
  message('notice');
  try {
    const table = kind === 'piece' ? 'catalog_pieces' : 'catalog_sections';
    const { data, error } = await db
      .from(table)
      .delete()
      .eq('id', row.id)
      .eq('revision', row.revision)
      .select('id');
    if (error) throw error;
    if (!data.length) throw conflict();
    if (kind === 'section') notifySections();
    const cleaned = await clean([...(row.images || []), row.model, row.cover_path]);
    await refresh();
    message(
      'notice',
      cleaned
        ? 'Eliminado del catálogo.'
        : 'Ficha eliminada. Quedaron archivos sin usar en el almacenamiento.',
    );
  } catch (err) {
    await refresh().catch(() => {});
    message('notice', explain(err), true);
  } finally {
    busy = false;
  }
}
$('add-piece').onclick = () => editor('piece');
$('add-section').onclick = () => editor('section');
$('cancel-edit').onclick = $('discard').onclick = () => {
  if (!busy) dlg.close();
};
dlg.addEventListener('cancel', (e) => {
  if (busy) e.preventDefault();
});
dlg.addEventListener('close', () => {
  clearPhotos();
  sectionEdit?.release();
  sectionEdit = null;
  $('edit-fields').oninput = null;
  $('edit-fields').replaceChildren();
  document.body.classList.remove('modal-open');
});
$('edit-form').onsubmit = async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const { kind, row, id } = editing,
    uploaded = [];
  let saved = false;
  $('edit-fields').disabled = true;
  $('save').disabled = true;
  message('edit-error', 'Guardando…');
  try {
    const name = $('f-name').value.trim();
    if (!name) throw invalid('Escribe un nombre.');
    const values = {};
    if (kind === 'section') {
      if (row && name !== row.name && !confirm('Cambiar el nombre interno modifica los enlaces y puede afectar las opciones de compra. ¿Continuar?')) {
        message('edit-error');
        return;
      }
      Object.assign(values, sectionEdit.values(), { name });
      if (!row) values.position = Math.max(0, ...sections.map(s => s.position)) + 1;
      if (sectionEdit.file) {
        const img = new Image();
        img.src = sectionEdit.previewUrl;
        try { await img.decode(); } catch { throw invalid('No se pudo leer la imagen. Elige otra portada.'); }
        values.cover_path = await uploadPhoto(sectionEdit.file, uploaded);
      }
    } else {
      values.position = Number($('f-position').value);
      if (!photoRows.length) throw invalid('Añade al menos una imagen.');
      const source = $('f-source').value.trim();
      if (source && !/^https:\/\/studio\.tripo3d\.ai\//i.test(source))
        throw invalid('Introduce un enlace de studio.tripo3d.ai.');
      Object.assign(values, {
        title: name,
        description: $('f-description').value.trim(),
        section_id: $('f-section').value,
        credit: $('f-credit').value.trim(),
        source_url: source || null,
        images: [],
      });
      const file = $('f-model').files[0];
      values.model =
        $('f-keepmodel')?.value === 'remove' ? null : row?.model || null;
      if (file) {
        if (file.size > 26214400 || file.size < 20)
          throw invalid('Elige un archivo GLB de hasta 25 MB.');
        try {
          inspectGlb(await file.arrayBuffer());
        } catch (err) {
          throw invalid(
            err instanceof SyntaxError
              ? 'El archivo GLB no es válido.'
              : err.message,
          );
        }
        const path = 'modelos/' + crypto.randomUUID() + '.glb';
        uploaded.push(path);
        const result = await db.storage
          .from(modelBucket)
          .upload(path, file.slice(0, file.size, 'model/gltf-binary'), {
            contentType: 'model/gltf-binary',
            cacheControl: '31536000',
          });
        if (result.error) throw result.error;
        values.model = path;
      }
      for (const photo of photoRows) {
        if (photo.path) {
          values.images.push(photo.path);
          continue;
        }
        values.images.push(await uploadPhoto(photo.file, uploaded));
      }
    }
    const table = db.from(
      kind === 'section' ? 'catalog_sections' : 'catalog_pieces',
    );
    const query = row
      ? table.update(values).eq('id', id).eq('revision', row.revision)
      : table.insert({ ...values, id });
    const { data, error } = await query.select('id');
    if (error) throw error;
    if (!data.length) throw conflict();
    saved = true;
    if (kind === 'section') notifySections();
    const cleaned = await clean([
      ...(row?.images || []).filter((path) => !values.images?.includes(path)),
      row?.cover_path !== values.cover_path ? row?.cover_path : null,
      row?.model !== values.model ? row?.model : null,
    ]).catch(() => false);
    dlg.close();
    await refresh();
    message(
      'notice',
      cleaned
        ? 'Cambios publicados en el catálogo.'
        : 'Cambios publicados. Quedaron archivos sin usar en el almacenamiento.',
    );
  } catch (err) {
    if (!saved) await clean(uploaded).catch(() => false);
    if (err.code === 'conflict' || err.code === '40001') await refresh().catch(() => {});
    message(
      dlg.open ? 'edit-error' : 'notice',
      saved
        ? 'El cambio se guardó. Recarga el panel para verlo.'
        : kind === 'section' && err.code === '23514'
          ? 'Revisa la imagen y la longitud de los textos de la sección.'
          : explain(err),
      true,
    );
  } finally {
    busy = false;
    $('edit-fields').disabled = false;
    $('save').disabled = false;
  }
};
entry();
