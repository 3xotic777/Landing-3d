import { colorLabel } from './finishes.js';

// One physical selection per canonical product page. The cheaper digital download
// is a separate purchase, never a lower bound for the price of a printed object.
export function physicalOffer(url, quote) {
  if (!Number.isSafeInteger(quote.unitPrice) || quote.unitPrice <= 0) return;
  return {
    '@type': 'Offer', url, name: quote.label,
    price: quote.unitPrice, priceCurrency: 'COP',
    availability: 'https://schema.org/OnlineOnly',
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': new URL('/#taller', url).href },
    eligibleRegion: { '@type': 'Country', name: 'Colombia' },
  };
}

export function selectionFields(url, quote, finish) {
  return {
    offers: physicalOffer(url, quote),
    color: finish.design?.painted ? undefined : finish.design
      ? finish.design.inks.map(([name]) => name).join(' / ') : colorLabel(finish),
  };
}
