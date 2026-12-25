// Only these fields may be rendered or included in Product metadata.
const kinds = { physical: 'Pieza impresa', digital: 'Archivo 3D', both: 'Pieza y archivo 3D' };
const dates = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric',
});
const score = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
export const kindLabel = value => kinds[value];
const day = date => new Date(Date.parse(date) - 5 * 3600000).toISOString().slice(0, 10);
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export async function publicReviews(db, pieceId, offset = 0) {
  try {
    const { data, error } = await db.rpc('piece_review_page', { target_piece: pieceId, start_at: offset })
      .abortSignal(AbortSignal.timeout(4000));
    if (error || !Number.isInteger(data?.count) || !Array.isArray(data.entries) ||
        (data.count && !(data.average >= 1 && data.average <= 5))) return null;
    return data;
  } catch { return null; } // A reviews outage must not prevent ordering or show a false score.
}

export function reviewFields(page) {
  if (!page?.count || !page.entries.length) return {};
  return {
    aggregateRating: { '@type': 'AggregateRating', ratingValue: page.average, reviewCount: page.count,
      bestRating: 5, worstRating: 1 },
    review: page.entries.map(entry => ({
      '@type': 'Review', author: { '@type': 'Person', name: entry.author },
      datePublished: day(entry.created_at), reviewBody: entry.body,
      reviewRating: { '@type': 'Rating', ratingValue: entry.rating, bestRating: 5, worstRating: 1 },
    })),
  };
}

export function reviewSummary(page) {
  if (!page) return { link: 'Reseñas', text: 'No pudimos cargar las reseñas.' };
  if (!page.count) return { link: 'Reseñas', text: 'Esta pieza aún no tiene reseñas. Si ya la recibiste, cuéntanos cómo te fue.' };
  const n = page.count + (page.count === 1 ? ' reseña' : ' reseñas');
  const value = score.format(page.average);
  return { link: '★ ' + value + ' · ' + n, text: value + ' de 5 · ' + n };
}

// Both the server and the viewer use this exact markup. Treat every customer
// field as plain text, including in the HTML returned before JS loads.
export function reviewRows(entries) {
  return entries.map(row => {
    const rating = Number(row.rating);
    const date = day(row.created_at);
    return '<li><div class="review-head"><strong>' + escape(row.author) + '</strong>' +
      '<span class="review-stars" role="img" aria-label="' + rating + ' de 5 estrellas">' +
      '★'.repeat(rating) + '<span>' + '☆'.repeat(5 - rating) + '</span></span></div>' +
      '<p>' + escape(row.body) + '</p>' +
      '<div class="review-byline"><span>Compra verificada · ' + escape(kindLabel(row.kind)) +
      '</span><time datetime="' + date + '">' + escape(dates.format(new Date(row.created_at))) +
      '</time></div></li>';
  }).join('');
}
