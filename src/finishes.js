import { whatsapp } from './catalog-data.js';
import designs from './piece-designs.json' with { type: 'json' };
import prices from './piece-prices.json' with { type: 'json' };

// The server, viewer and order link must agree before and after a selection.
export const colors = [
  ['Blanco', '#faf9f5'], ['Negro', '#333237'], ['Turquesa', '#00aaa3'],
  ['Azul', '#4176d1'], ['Lila', '#ab89d0'], ['Coral', '#ec745c'],
  ['Amarillo', '#efbf48'], ['Verde', '#54815f'],
];
export const white = () => ({ mix: false, slots: [0] });
export const initialFinish = design => design?.defaultDesign ? { ...white(), design } : white();
export const designLabel = design => design?.painted ? 'Pintada a mano' : 'Con diseño';
export const colorLabel = ({ slots }) => slots.map(i => colors[i][0]).join(' · ');

export function pieceKey(piece) {
  return piece.model ? piece.model.split('/').pop() : piece.images[0]?.match(/^\/media\/([a-z0-9-]+)\.webp$/)?.[1];
}

export function designFor(piece) {
  const key = pieceKey(piece);
  return Object.hasOwn(designs, key) ? { ...designs[key], key } : null;
}

const pesos = new Intl.NumberFormat('es-CO');

export function quoteFor(piece, finish) {
  const key = pieceKey(piece);
  const rates = Object.hasOwn(prices, key) ? prices[key] : null;
  const { design, mix } = finish;
  // A custom mix needs a quote even while only its first color is selected.
  const variant = design?.painted ? 'painted' : design ? 'design' : 'single';
  const rate = mix ? null : rates?.[variant];
  const amount = rate ? '$' + pesos.format(rate) + ' COP' : 'A cotizar';
  const size = rates?.size || '';
  const note = rate ? 'Precio sugerido por unidad, sin impuestos ni envío.'
    : mix ? 'Cotiza tu combinación por WhatsApp.'
    : 'Consulta el precio de esta pieza por WhatsApp.';

  const label = design ? designLabel(design) + ' · ' + design.name
    : (mix ? 'Combinación · ' : 'Un color · ') + colorLabel(finish);
  let message = 'Hola, quiero cotizar «' + piece.title + '». ' + label + '.';
  if (design && !design.painted) {
    message += ' Los filamentos son ' + design.inks.map(([ink, , zone]) => ink + ' (' + zone + ')').join(', ') + '.';
  }
  if (mix && finish.slots.length > 1) message += ' De la base a la parte superior.';
  if (size) message += ' ' + size + '.';
  if (rate) message += ' Vi un precio de ' + amount + ' por unidad, antes de impuestos y envío.';
  const link = new URL(whatsapp);
  link.searchParams.set('text', message);
  return { amount, size, note, label, href: link.href };
}
