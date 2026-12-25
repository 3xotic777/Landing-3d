import { whatsapp } from './catalog-data.js';
import { priceFor } from './pricing.js';
import { siestaModel, siestaPrice } from './siesta.js';
import designs from './piece-designs.json' with { type: 'json' };
import prices from './piece-prices.json' with { type: 'json' };
import engineering from './engineering.json' with { type: 'json' };
import technicalPrices from './engineering-prices.json' with { type: 'json' };

// The server, viewer and order link must agree before and after a selection.
export const colors = [
  ['Blanco', '#faf9f5'], ['Negro', '#333237'], ['Turquesa', '#00aaa3'],
  ['Azul', '#4176d1'], ['Lila', '#ab89d0'], ['Coral', '#ec745c'],
  ['Amarillo', '#efbf48'], ['Verde', '#54815f'],
];
export const white = () => ({ mix: false, slots: [0] });
export const isEngineering = piece => piece?.sectionSlug === 'ingenieria';
export function engineeringSpec(piece) {
  if (!isEngineering(piece)) return;
  const key = pieceKey(piece);
  if (Object.hasOwn(engineering, key)) return engineering[key];
}

export function initialFinish(design, piece) {
  if (!isEngineering(piece)) return design ? { ...white(), design } : white();
  const color = engineeringSpec(piece)?.color;
  const slot = colors.findIndex(([name]) => name === color);
  return { mix: false, slots: [Math.max(0, slot)] };
}
export const designLabel = design => design?.painted ? 'Pintada a mano' : 'Con diseño';
export const colorLabel = ({ slots }) => slots.map(i => colors[i][0]).join(' · ');

export function pieceKey(piece) {
  return piece.model ? piece.model.split('/').pop() : piece.images[0]?.match(/^\/media\/([a-z0-9-]+)\.webp$/)?.[1];
}

export function designFor(piece) {
  if (isEngineering(piece)) return null;
  const key = pieceKey(piece);
  const animal = siestaModel(piece);
  if (animal) return { key, name: 'Modo Siesta', whiteBaseOnly: true, inks: animal.inks };
  return Object.hasOwn(designs, key) ? { ...designs[key], key } : null;
}

const pesos = new Intl.NumberFormat('es-CO');
export const formatCOP = value => '$' + pesos.format(value) + ' COP';
export const shippingNote = 'Envío gratis en Bogotá. Al resto de Colombia, $10.000 por pedido.';
export const deliveryEstimate = 'Entrega estimada en 5 a 15 días hábiles desde la aprobación del pago.';
export const deliveryBreakdown = 'Preparación de 3 a 10 días hábiles y transporte de 2 a 5 días hábiles.';

export function quoteFor(piece, finish) {
  const key = pieceKey(piece);
  const rates = Object.hasOwn(prices, key) ? prices[key] : null;
  const { mix } = finish;
  const design = isEngineering(piece) ? null : finish.design;
  const animal = siestaModel(piece);
  const whiteBaseOnly = animal || designs[key]?.whiteBaseOnly;
  const unsupported = whiteBaseOnly && !design && (finish.slots.length !== 1 || finish.slots[0] !== 0);
  // A custom mix needs a quote even while only its first color is selected.
  const variant = design?.painted ? 'painted' : design ? 'design' : 'single';
  const original = animal ? siestaPrice : rates?.[variant] ?? (engineeringSpec(piece) ? technicalPrices[key] : null);
  const pricing = mix || unsupported ? { unitPrice: null } : priceFor(piece, variant, original);
  const rate = pricing.unitPrice;
  const amount = rate ? formatCOP(rate) : 'A cotizar';
  const size = animal?.size || rates?.size || engineeringSpec(piece)?.size || '';
  const note = rate ? 'Precio por unidad con impuestos incluidos. ' + shippingNote + ' ' + deliveryEstimate
    : mix ? 'Cotiza tu combinación por WhatsApp.'
    : 'Consulta el precio de esta pieza por WhatsApp.';

  const label = design ? designLabel(design) + ' · ' + design.name
    : whiteBaseOnly && rate ? 'En blanco · Sin diseño'
    : (mix ? 'Combinación · ' : 'Un color · ') + colorLabel(finish);
  let message = 'Hola, quiero cotizar «' + piece.title + '». ' + label + '.';
  if (design && !design.painted && !animal) {
    message += (whiteBaseOnly || design.inks.length > 4 ? ' El acabado combina ' : ' Los filamentos son ') +
      design.inks.map(([ink, , zone]) => ink + ' (' + zone + ')').join(', ') + '.';
  }
  if (mix && finish.slots.length > 1) message += ' De la base a la parte superior.';
  if (size) message += ' ' + size + '.';
  if (rate) message += ' Vi un precio de ' + amount + ' por unidad con impuestos incluidos. ' + shippingNote;
  const link = new URL(whatsapp);
  link.searchParams.set('text', message);
  return { amount, size, note, label, href: link.href, ...pricing, variant: mix ? 'mix' : variant };
}
