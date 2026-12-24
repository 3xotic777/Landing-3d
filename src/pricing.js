// Deployed with the store and the order service. All amounts are integer COP.
// Even a 99-unit order with national delivery must fit shop_orders.total (int4).
export const maxPrice = Math.floor((2147483647 - 10000) / 99);
export const validPrice = value => Number.isInteger(value) && value > 0 && value <= maxPrice;
const localDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
});
export function shopDay(when = Date.now()) {
  const parts = Object.fromEntries(localDate.formatToParts(when).map(({ type, value }) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
export const priceKey = variant => variant === 'painted' ? 'design' : variant;

export function promotionStatus(promo, day = shopDay()) {
  if (promo.ends_on && promo.ends_on < day) return 'expired';
  if (!promo.enabled) return 'paused';
  if (promo.starts_on > day) return 'scheduled';
  return 'active';
}

export function appliesTo(promo, piece, variant) {
  return (!promo.piece_id || promo.piece_id === piece.id)
    && (!promo.section_id || promo.section_id === piece.section_id)
    && (promo.variant === 'all' || promo.variant === variant
      || (promo.variant === 'physical' && variant !== 'digital'));
}

// A sale can only lower a purchasable price. Neither discounts nor overrides
// determine whether a finish, a combination or a download actually exists.
export function priceFor(piece, variant, original, day = shopDay()) {
  const key = priceKey(variant);
  const regularPrice = piece['price_' + key] ?? original ?? null;
  const result = { originalPrice: original ?? null, regularPrice, unitPrice: null, promotion: null };
  if (!validPrice(regularPrice)) return result;
  result.unitPrice = regularPrice;
  for (const promo of piece.promotions || []) {
    if (!appliesTo(promo, piece, key) || promotionStatus(promo, day) !== 'active') continue;
    const percent = promo.percent_off;
    const amount = percent == null ? promo.sale_price :
      Number.isInteger(percent) && percent > 0 && percent < 100
        ? Math.round(regularPrice * (100 - percent) / 100) : null;
    if (validPrice(amount) && amount < result.unitPrice) {
      result.unitPrice = amount;
      result.promotion = promo;
    }
  }
  return result;
}

export const saleLabel = promo => promo.percent_off ? '−' + promo.percent_off + ' %' : 'Oferta';
const dateLabel = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});
export const saleDate = date => dateLabel.format(new Date(date + 'T00:00:00Z'));
