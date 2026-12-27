import { el } from './shared.js';
import { fileFor } from './purchase.js';

// These are reference renders of the projects in the ZIP. The selection is
// independent of the quote for a printed piece and never updates the cart.
const options = [
  ['tanda', 'Por tandas', 'Imprime cada placa con un solo PLA y cambia de rollo entre tandas.'],
  ['marfil', 'Marfil', 'Imprime todo en un tono claro y pinta la maqueta a tu gusto.'],
  ['color', '4 colores', 'Usa los cuatro tonos asignados en el CFS. Las purgas consumen más PLA.'],
];

export function showKitPreview(piece) {
  document.getElementById('kit-preview')?.remove();
  const file = fileFor(piece);
  if (!file?.kit) return;
  const preview = el('details', 'kit-preview');
  preview.id = 'kit-preview';
  preview.append(el('summary', '', 'Ver los 3MF antes de pintar'));
  const intro = 'El ZIP incluye las tres opciones, dos pruebas de ajuste y una guía ilustrada para armar ' +
    file.kit.parts + ' piezas. Elige una opción para comparar el consumo.';
  preview.append(el('p', '', intro));
  const controls = el('div', 'kit-options');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Opciones incluidas en la descarga');
  const photo = el('img');
  photo.decoding = 'async';
  photo.width = photo.height = 640;
  const data = el('p', 'kit-values');
  data.setAttribute('aria-live', 'polite');
  const note = el('p', 'kit-note');
  const select = ([id, label, help]) => {
    const info = file.kit[id];
    Array.from(controls.children).forEach(b => b.setAttribute('aria-pressed', String(b.value === id)));
    data.textContent = info.plates + ' placas · ' + info.grams.toLocaleString('es-CO') + ' g · ' +
      Math.floor(info.minutes / 60) + ' h ' + info.minutes % 60 + ' min';
    photo.src = '/disenos/impresion/' + file.key + '-' + id + '.webp';
    photo.alt = piece.title + ', vista digital sin pintar. ' + label;
    note.textContent = help + ' Estimación de Creality Print para SPARKX i7.';
  };
  for (const option of options) {
    const button = el('button', '', option[1]);
    button.type = 'button';
    button.value = option[0];
    button.onclick = () => select(option);
    controls.append(button);
  }
  preview.append(controls, photo, data, note);
  preview.addEventListener('toggle', () => {
    if (preview.open && !photo.getAttribute('src')) select(options[0]);
  });
  document.getElementById('figure-file-add').after(preview);
}
