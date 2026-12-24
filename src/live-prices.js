import { db, el } from './shared.js';
import { promotionQuery } from './catalog-data.js';
import { initialQuote } from './catalog-media.js';
import { shopDay, saleLabel } from './pricing.js';

export function updateExamples(pieces) {
  for (const link of document.querySelectorAll('[data-sample]')) {
    const piece = pieces.find(p => p.id === link.dataset.sample);
    link.hidden = !piece;
    if (!piece) continue;
    const quote = initialQuote(piece);
    const text = link.querySelector('strong');
    text.textContent = quote.amount;
    if (quote.promotion) text.append(' ', el('mark', '', saleLabel(quote.promotion)));
  }
}

// Refresh only pricing data. Keep the visitor's search, pose and selected finish.
export function watchPrices(pieces, render) {
  let refreshed = Date.now(), pending = false;
  async function update() {
    if (document.hidden) { refreshed = 0; return; }
    if (pending) return;
    pending = true;
    try {
      const [prices, promos] = await Promise.all([
        db.from('catalog_pieces').select('id,price_single,price_design,price_digital'),
        promotionQuery(db),
      ]);
      if (prices.error || promos.error) return;
      const byId = new Map(prices.data.map(row => [row.id, row]));
      for (const piece of pieces) {
        const row = byId.get(piece.id);
        if (row) Object.assign(piece, row, { promotions: promos.data });
      }
      refreshed = Date.now();
    } catch {
      // Keep the last catalog data while offline. An expired discount still drops out.
    } finally {
      pending = false;
      render();
    }
  }
  function nextDay() {
    const midnight = Date.parse(shopDay() + 'T00:00:00-05:00') + 86400000;
    setTimeout(() => { nextDay(); update(); }, Math.max(1000, midnight - Date.now() + 1000));
  }
  nextDay();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (Date.now() - refreshed > 30000 || shopDay(refreshed) !== shopDay())) update();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) update(); });
  window.addEventListener('storage', event => { if (event.key === 'capa:precios') update(); });
  return update;
}
