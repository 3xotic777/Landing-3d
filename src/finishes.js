import { whatsapp } from './catalog-data.js';
import { priceFor } from './pricing.js';
import { isNameTag, namePrice } from './name-tag.js';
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
export const designLabel = design =>
  design?.painted || (design?.mechanism && !design.filamentOnly) ? 'Pintada a mano' : 'Con diseño';
export const colorLabel = ({ slots }) => slots.map(i => colors[i][0]).join(' · ');

// The order service can reconstruct a set from its permanent ID, even after
// the cover or the public title changes. Each ID is one physical line.
const sets = new Map([
  ['6db78cf4-9e0e-4bab-a6a1-267d40c714ff', 'coleccion-alien-vs-predator'],
  ['adc4dac4-f0ce-4ca4-8144-52bc2dfcc72f', 'coleccion-hogwarts'],
  ['ab81fdba-ad3d-4070-9463-896ff6fcad92', 'coleccion-pequenos-guerreros'],
]);
export const setKey = piece => sets.get(piece?.id);

export function pieceKey(piece) {
  if (setKey(piece)) return setKey(piece);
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
// Receipts retain immutable IDs, including when the listing is renamed or retired.
const shelfIds = new Set([
  '1eb0260e-933e-43f5-b40c-8fbc50d07427', // Fortaleza Medieval
  '0fa1a9a5-4e15-4c18-a9a0-4ef7b8a6d728', // Castillo Shiro
  '8d9b89b8-4bc8-4ff8-83d4-973eb686444a', // Palacio Zahara
]);
export const isCastleShelf = piece => shelfIds.has(piece?.id) ||
  ['giro/repisa-fortaleza', 'giro/repisa-shiro', 'giro/repisa-zahara'].includes(piece?.model);

const sculptures = [
  ['7ea5d161-60a5-4ef9-afd4-a28631f76dd1', 'giro/xenomorfo'],
  ['0ed1aabd-e10a-4efc-ad91-289b51de05af', 'giro/predator'],
  ['03b621d4-4faa-4d2a-890e-f88430dfd40d', 'giro/nacar-reina-biomecanica'],
  ['ff2220fa-330f-4568-9580-68d83eccba11', 'giro/aurea-angel-biomecanico'],
];

export function preparationFor(piece) {
  if (setKey(piece) === 'coleccion-pequenos-guerreros') return 'warriors';
  if (setKey(piece) === 'coleccion-alien-vs-predator') return 'duel';
  if (setKey(piece) === 'coleccion-hogwarts') return 'sculpture';
  if (isCastleShelf(piece)) return 'shelf';
  if (sculptures.some(([id, model]) => piece?.id === id || piece?.model === model)) return 'sculpture';
  return 'standard';
}

export function preparationForOrder(lines, pieces = []) {
  let result = 'standard';
  for (const line of lines ?? []) {
    if (line.variant === 'digital' || line.unitPrice === null) continue;
    const item = pieces.find(p => p.id === line.pieceId) ?? { id: line.pieceId };
    const type = preparationFor(item);
    if (type === 'warriors') return type;
    if (type === 'shelf' || (type === 'duel' && result !== 'shelf') ||
        (type === 'sculpture' && result === 'standard')) result = type;
  }
  return result;
}

export const includesShelf = (lines, pieces) => preparationForOrder(lines, pieces) === 'shelf';

export function deliveryWindow(type = 'standard') {
  const preparation = type === 'warriors' ? [28, 40] : ['duel', 'shelf'].includes(type) ? [18, 25] : type === 'sculpture' ? [8, 15] : [3, 10];
  const transit = [2, 5];
  const [min, max] = preparation.map((days, i) => days + transit[i]);
  return {
    preparation, transit,
    estimate: 'Entrega estimada en ' + min + ' a ' + max + ' días hábiles desde la aprobación del pago.',
    breakdown: 'Preparación de ' + preparation.join(' a ') + ' días hábiles y transporte de ' +
      transit.join(' a ') + ' días hábiles.',
  };
}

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
  const custom = isNameTag(piece);
  const original = custom ? namePrice : animal ? siestaPrice : rates?.[variant] ?? (engineeringSpec(piece) ? technicalPrices[key] : null);
  const pricing = mix || unsupported ? { unitPrice: null } : priceFor(piece, variant, original);
  const rate = pricing.unitPrice;
  const amount = rate ? formatCOP(rate) : 'A cotizar';
  const size = custom ? 'Ancho según el nombre · 3,72 mm de grosor' : animal?.size || rates?.size || engineeringSpec(piece)?.size || '';
  const delivery = deliveryWindow(preparationFor(piece));
  const unit = setKey(piece) ? 'colección completa' : 'unidad';
  const note = rate ? 'Precio por ' + unit + ' con impuestos incluidos. ' + shippingNote + ' ' + delivery.estimate
    : mix ? 'Cotiza tu combinación por WhatsApp.'
    : 'Consulta el precio de esta pieza por WhatsApp.';

  const label = custom ? 'Nombre personalizado en relieve · Dos colores' : design ? designLabel(design) + ' · ' + design.name
    : setKey(piece) && rate ? 'En blanco · ' + designs[key].name
    : whiteBaseOnly && rate ? 'En blanco · Sin diseño'
    : (mix ? 'Combinación · ' : 'Un color · ') + colorLabel(finish);
  let message = 'Hola, quiero cotizar «' + piece.title + '». ' + label + '.';
  if (design && !design.painted && !animal) {
    message += (whiteBaseOnly || design.inks.length > 4 ? ' El acabado combina ' : ' Los filamentos son ') +
      design.inks.map(([ink, , zone]) => ink + ' (' + zone + ')').join(', ') + '.';
  }
  if (mix && finish.slots.length > 1) message += ' De la base a la parte superior.';
  if (size) message += ' ' + size + '.';
  if (rate) message += ' Vi un precio de ' + amount + ' por ' + unit + ' con impuestos incluidos. ' + shippingNote;
  const link = new URL(whatsapp);
  link.searchParams.set('text', message);
  return { amount, size, note, label, delivery, href: link.href, ...pricing, variant: custom ? 'name' : mix ? 'mix' : variant };
}
