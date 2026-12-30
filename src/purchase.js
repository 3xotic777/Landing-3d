import { colors, designFor, formatCOP, pieceKey, quoteFor, white } from './finishes.js';
import printFiles from './print-files.json' with { type: 'json' };
import { validPhone } from './quote-rules.js';
import { priceFor } from './pricing.js';
import { siestaNumber } from './siesta.js';
import { isNameTag } from './name-tag.js';

export const outsideShipping = 10000;
export const bogota = 'Bogotá D.C.';
export const departments = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá',
  'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare',
  'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo',
  'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima',
  'Valle del Cauca', 'Vaupés', 'Vichada',
];
export const validId = value => typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export const isAttempt = id => validId(id) && id[14] === '4' && /[89ab]/i.test(id[19]);
export const validProof = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export async function fingerprint(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

// A gallery image alone cannot qualify an unrelated listing for a download.
export function fileFor(piece) {
  if (!piece) return null;
  const key = pieceKey(piece);
  const file = Object.hasOwn(printFiles, key) && printFiles[key];
  if (!file || file.id !== piece.id || !Number.isSafeInteger(file.price) || file.price < 1) return null;
  const pricing = priceFor(piece, 'digital', file.price);
  if (!pricing.unitPrice) return null;
  return { ...file, ...pricing, price: pricing.unitPrice, key, path: key + '/' + file.revision + '.zip',
    url: '/pago/?pieza=' + piece.id + '&acabado=digital' };
}

export function purchaseUrl(piece, finish) {
  if (siestaNumber(piece) || isNameTag(piece)) return null; // Only the basket captures both options.
  const quote = quoteFor(piece, finish);
  if (!quote.unitPrice) return null;
  const params = new URLSearchParams({ pieza: piece.id, acabado: quote.variant });
  if (quote.variant === 'single') params.set('color', colors[finish.slots[0]][0]);
  return '/pago/?' + params;
}

export const fileOffer = file => ({
  info: file.format + ' · Sin envío',
  price: formatCOP(file.price),
});

// Rebuild from the published model, never from a label, price or design supplied by a browser.
export function resolveItem(piece, variant, color) {
  if (!piece || isNameTag(piece)) return null;
  if (variant === 'digital') {
    const file = fileFor(piece);
    if (!file || color != null) return null;
    return { file, quote: { unitPrice: file.price, regularPrice: file.regularPrice, promotion: file.promotion,
      variant, amount: formatCOP(file.price),
      label: 'Solo archivo 3D · ' + file.format, size: file.size } };
  }
  const finish = white();
  if (variant === 'single') {
    const index = colors.findIndex(([name]) => name === color);
    if (index < 0) return null;
    finish.slots = [index];
  } else {
    const design = designFor(piece);
    if (color != null || !design || variant !== (design.painted ? 'painted' : 'design')) return null;
    finish.design = design;
  }
  const quote = quoteFor(piece, finish);
  if (!Number.isSafeInteger(quote.unitPrice) || quote.unitPrice <= 0) return null;
  return { finish, quote };
}

export function totals(unitPrice, quantity, zone) {
  if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0 || !Number.isInteger(quantity) ||
      quantity < 1 || quantity > 99 || !['bogota', 'national', 'digital'].includes(zone) ||
      (zone === 'digital' && quantity !== 1)) return null;
  const subtotal = quantity * unitPrice;
  const shipping = zone === 'national' ? outsideShipping : 0;
  const total = subtotal + shipping;
  return Number.isSafeInteger(total) ? { subtotal, shipping, total } : null;
}

function field(value, min, max) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/u.test(value)) return '';
  const text = value.trim().replace(/\s+/gu, ' ');
  return text.length >= min && text.length <= max ? text : '';
}

export function delivery(input) {
  if (!input || !['bogota', 'national', 'digital'].includes(input.zone)) return null;
  const name = field(input.name, 2, 100);
  const email = field(input.email, 5, 200);
  if (!name || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(email)) return null;
  if (input.zone === 'digital') return input.variant === 'digital' ? { name, email } : null;
  if (input.variant === 'digital') return null;
  const phone = field(input.phone, 7, 28);
  const address = field(input.address, 5, 180);
  const local = input.zone === 'bogota';
  const department = local ? bogota : field(input.department, 2, 45);
  const city = local ? bogota : field(input.city, 2, 85);
  if (!validPhone(phone) || !address) return null;
  if (local && ((input.city && input.city !== bogota) || (input.department && input.department !== bogota))) return null;
  if (!local && (!departments.includes(department) || !city ||
    /^(?:santafe(?:de)?)?bogota(?:dc|distritocapital)?$/.test(city.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'')))) return null;
  return { name, phone, email, address, department, city };
}

export const statusText = {
  created: 'Pendiente de pago', pending: 'En verificación', paid: 'Pago aprobado',
  failed: 'Pago rechazado', canceled: 'Pago cancelado o vencido',
  refunded: 'Pago devuelto', partial: 'Devolución parcial', review: 'Requiere revisión',
};
