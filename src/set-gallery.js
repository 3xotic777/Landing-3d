import './sets.css';
import { el, imageUrl } from './shared.js';
import { imageAlt } from './catalog-media.js';
import { setFor, setPhoto, partPhoto } from './sets.js';
import { setInventory, setPrices } from './set-catalog.js';

const $ = id => document.getElementById(id);
const details = [['', 'Frente'], ['-perfil', 'Perfil'], ['-atras', 'Reverso'], ['-detalle', 'Retrato'], ['-blanco', 'En blanco']];

function inspector() {
  const dialog = $('part-dialog');
  const photo = $('part-image');
  const modes = $('part-modes');
  let product, index, view;

  function repaint() {
    const set = setFor(product);
    const [name, size, detail] = set.pieces[index];
    const suffix = details[view][0];
    photo.src = partPhoto(product, index, suffix);
    photo.alt = name + ' · ' + (view === 3 && set.detailTitle || details[view][1]);
    $('part-header').textContent = set.title + '  /  ' + (index + 1) + ' de ' + set.pieces.length;
    $('part-title').textContent = name;
    $('part-size').textContent = size;
    $('part-description').textContent = detail;
    for (const [i, b] of [...modes.children].entries()) {
      if (i === 3) b.textContent = set.detailTitle ?? details[i][1];
      b.hidden = i === 3 && !set.portraits;
      b.setAttribute('aria-pressed', String(i === view));
    }
    $('part-art').scrollTo(0, 0);
  }
  function move(delta) {
    const len = setFor(product).pieces.length;
    index = (index + delta + len) % len;
    repaint();
  }
  for (const [i, [, text]] of details.entries()) {
    const b = el('button', '', text);
    b.type = 'button';
    b.onclick = () => { view = i; repaint(); };
    modes.append(b);
  }
  $('part-back').onclick = () => move(-1);
  $('part-forward').onclick = () => move(1);
  $('part-close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  });
  dialog.onclick = e => {
    if (e.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
    }
  };
  dialog.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
    photo.removeAttribute('src');
  });
  return (piece, i, blank) => {
    product = piece;
    index = i;
    view = blank ? 4 : 0;
    repaint();
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add('modal-open');
    $('part-close').focus({ preventScroll: true });
  };
}

// These views only inspect the printed pieces. The finish and quantity belong
// to the parent listing and can never be changed by the detail dialog.
export function mountSetGallery(selectView) {
  const parts = $('set-inventory');
  const views = $('set-views');
  const open = inspector();
  let current, blank;
  parts.onclick = e => {
    const item = e.target.closest('button[data-part]');
    if (item) open(current, Number(item.dataset.part), blank);
  };
  $('set-jump').onclick = () => {
    parts.focus({ preventScroll: true });
    parts.scrollIntoView({ block: 'start' });
  };
  function prices(piece) {
    const set = setFor(piece);
    if (!set) return;
    const [single, painted] = setPrices(piece);
    for (const [button, label, quote] of [
      [$('single-color'), 'En blanco', single], [$('piece-design'), 'Pintada a mano', painted],
    ]) button.replaceChildren(label, el('small', '', quote.amount.replace(' COP', '')));
    $('finish-name').textContent = 'El acabado se aplica a toda la colección.';
  }
  function select(piece, finish) {
    const set = setFor(piece);
    const active = Boolean(set);
    $('stage-photo').closest('.figure-studio').classList.toggle('set-offer', active);
    parts.hidden = views.hidden = $('set-jump').hidden = !active;
    parts.replaceChildren();
    views.replaceChildren();
    current = piece;
    blank = !finish.design;
    if (!active) return;
    $('set-jump').textContent = 'Ver las ' + set.count + ' ↓';
    prices(piece);
    parts.innerHTML = setInventory(piece, blank);
    for (const i of piece.images.keys()) {
      const view = el('button', '', set.views[i] ?? 'Vista ' + (i + 1));
      view.type = 'button';
      view.onclick = () => selectView(i);
      views.append(view);
    }
  }
  function show(index) {
    const path = setPhoto(current, current.images[index], blank);
    $('stage-image').src = imageUrl(path);
    $('stage-image').alt = imageAlt(current, path);
    $('stage-category').textContent = (index + 1) + ' / ' + current.images.length + ' · ' +
      (blank ? 'En blanco' : 'Pintada a mano');
    $('stage-photo').setAttribute('aria-label', 'Ver siguiente imagen de ' + current.title);
    $('figure-hint').textContent = '';
    $('figure-note').textContent = blank ? 'Piezas en blanco para pintar en casa. Pinturas no incluidas.'
      : 'Vista digital. Los tonos de la pintura a mano pueden variar.';
    if (setFor(current).views[index] === 'En exhibición')
      $('figure-note').textContent = 'La tarima de exhibición no está incluida en la colección.';
    [...views.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
  }
  return { select, show, prices };
}
