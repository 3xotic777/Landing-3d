import { designFor, designLabel, quoteFor, white } from './finishes.js';
import { fileFor } from './purchase.js';
import { appliesTo, priceFor, shopDay, validPrice } from './pricing.js';

// Empty means restore the original catalog price (or "A cotizar" on an unpriced piece).
export function parseCOP(value) {
  const text = value.trim();
  if (!text) return null;
  if (!/^\$?\s*(?:\d+|\d{1,3}(?:\.\d{3})+)(?:\s*COP)?$/i.test(text)) return NaN;
  const price = Number(text.replace(/[^0-9]/g, ''));
  return validPrice(price) ? price : NaN;
}

export function priceOptions(piece) {
  const design = designFor(piece);
  const options = [{ ...quoteFor(piece, white()), key: 'single',
    name: design?.whiteBaseOnly ? 'En blanco' : 'Un color' }];
  if (design) options.push({ ...quoteFor(piece, { ...white(), design }),
    key: 'design', name: designLabel(design) });
  const file = fileFor(piece);
  if (file) options.push({ ...file, key: 'digital', name: 'Archivo 3D' });
  return options;
}

export function priceChanges(options, inputs) {
  const changes = {};
  for (const option of options) {
    const value = parseCOP(inputs[option.key]);
    if (Number.isNaN(value)) return null;
    const original = option.originalPrice;
    if ((value ?? original) !== option.regularPrice)
      changes['price_' + option.key] = value === original ? null : value;
  }
  return changes;
}

// Preview the first applicable day, with the same overlap rules as checkout.
export function previewSale(rows, draft, today = shopDay()) {
  const day = draft.starts_on > today ? draft.starts_on : today;
  const result = { day, pieces: 0, matched: 0, better: 0, examples: [] };
  for (const { piece, options } of rows) {
    let matched = false;
    const others = (piece.promotions || []).filter(p => p.id !== draft.id);
    const next = { ...piece, promotions: [...others, { ...draft, enabled: true }] };
    for (const option of options) {
      if (!option.regularPrice || !appliesTo(draft, piece, option.key)) continue;
      if (!matched) result.pieces++;
      matched = true;
      result.matched++;
      const price = priceFor(next, option.key, option.originalPrice, day);
      if (price.promotion && price.promotion !== next.promotions.at(-1)) result.better++;
      if (result.examples.length < 3) result.examples.push({ piece, name: option.name, ...price });
    }
  }
  return result;
}
