import './tag-editor.css';
import './tag-shop.css';
import { showQuote } from './filaments.js';
import { white } from './finishes.js';
import { nameId } from './name-tag.js';

const $ = id => document.getElementById(id);

export function mountNameShop(cart) {
  const panel = $('tag-shop'), stage = $('tag-stage'), photo = $('stage-photo');
  const studio = stage.closest('.figure-studio'), viewer = $('stage-view');
  let piece, editor, sizeLabel, generation = 0;
  function select(tag, g) {
    if (!piece) return;
    $('stage-category').textContent = tag ? 'Tu diseño' : 'Ejemplo';
    $('figure-hint').textContent = g ? 'Pieza de ' + sizeLabel(g.bounds) : '';
    cart.select(piece, white(), { pieceId: nameId, variant: 'name', quantity: 1, ...tag });
  }
  function refresh() {
    if (!piece) return;
    showQuote('figure', piece, white());
    editor?.paint();
  }
  async function show(product) {
    const ticket = ++generation;
    piece = product;
    studio.classList.add('named');
    viewer.hidden = true;
    photo.hidden = false;
    photo.disabled = true;
    photo.classList.remove('sculpture');
    photo.style.removeProperty('--studio-image');
    $('stage-image').src = piece.images[0];
    $('stage-image').alt = 'Llaveros de Valentina, Mateo y Diego en tres tipos de letra';
    $('retry-figure').hidden = true;
    $('figure-hint').textContent = 'Preparando la vista previa…';
    $('stage-category').textContent = 'Llaveritos';
    showQuote('figure', piece, white());
    cart.select(piece, white(), { pieceId: nameId, variant: 'name', quantity: 1 });
    try {
      if (!editor) {
        const mod = await import('./tag-editor.js');
        if (generation !== ticket) return;
        sizeLabel = mod.sizeLabel;
        editor = mod.createEditor(panel, stage, select);
      }
      editor.paint();
      stage.hidden = panel.hidden = false;
      photo.hidden = true;
    } catch {
      if (generation !== ticket) return;
      $('figure-hint').textContent = 'Recarga la página o pide tu llavero por WhatsApp.';
    }
  }
  function close() {
    generation++;
    piece = null;
    studio.classList.remove('named');
    stage.hidden = panel.hidden = true;
  }
  return { show, close, refresh };
}
