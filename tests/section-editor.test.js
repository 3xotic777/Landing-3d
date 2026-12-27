import test from 'node:test';
import assert from 'node:assert/strict';
import { sectionDefaults, sectionOrder, sectionOverrides } from '../src/section-editor.js';
import { collectionCopy } from '../src/collections.js';

const row = { id: 'bn', slug: 'blanco-y-negro', name: 'Blanco y negro' };
const pieces = ['Castillo', 'Ajedrez'].map((title, id) =>
  ({ id: String(id), title, section_id: row.id, images: ['/media/' + id + '.webp'] }));

test('Guardar el título de la tarjeta mantiene los recuentos y pies de foto automáticos', () => {
  const defaults = sectionDefaults(row, pieces);
  const patch = sectionOverrides({ ...defaults, card_title: '  Dos tonos  ' }, defaults);
  assert.equal(patch.card_title, 'Dos tonos');
  assert.equal(patch.card_caption, null);
  assert.equal(patch.page_intro, null);
  assert.equal(patch.seo_description, null);
  assert.match(collectionCopy({ ...row, ...patch }, 3).intro, /3 diseños/);
});

test('Restaurar descarta los textos previos y adapta la vista previa a cada portada', () => {
  const custom = { ...row, page_intro: 'Anterior', card_title: 'Arte', cover_path: 'uploads/a.webp' };
  const defaults = sectionDefaults(custom, pieces, { cover_piece_id: '1' });
  assert.equal(defaults.card_caption, 'Ajedrez');
  assert.notEqual(defaults.page_intro, custom.page_intro);
  assert.notEqual(defaults.card_title, custom.card_title);
  const cleared = sectionOverrides({ ...defaults, page_intro: '   ' }, defaults);
  assert.ok(Object.values(cleared).every(value => value === null));
  const local = sectionDefaults(custom, pieces, {}, 'blob:imagen');
  assert.equal(local.card_caption, '');
  assert.equal(local.cover_alt, local.card_title);
});

test('El orden incluye la revisión de cada sección en su nueva posición', () => {
  const sections = [{ id: 'a', revision: 5 }, { id: 'b', revision: 2 }, { id: 'c', revision: 9 }];
  assert.deepEqual(sectionOrder([sections[2], sections[0], sections[1]]), {
    ordered_ids: ['c', 'a', 'b'], expected_revisions: [9, 5, 2],
  });
});
