import { colorLabel, deliveryEstimate, shippingNote } from './finishes.js';
import { outsideShipping } from './purchase.js';

// One physical selection per canonical product page. The cheaper digital download
// is a separate purchase, never a lower bound for the price of a printed object.
export function physicalOffer(url, quote) {
  if (!Number.isSafeInteger(quote.unitPrice) || quote.unitPrice <= 0) return;
  return {
    '@type': 'Offer', url, name: quote.label,
    price: quote.unitPrice, priceCurrency: 'COP',
    ...(quote.promotion && {
      priceValidUntil: quote.promotion.ends_on || undefined,
      priceSpecification: {
        '@type': 'UnitPriceSpecification', priceType: 'https://schema.org/StrikethroughPrice',
        price: quote.regularPrice, priceCurrency: 'COP',
      },
    }),
    availability: 'https://schema.org/OnlineOnly',
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': new URL('/#taller', url).href },
    eligibleRegion: { '@type': 'Country', name: 'Colombia' },
    // Use the national range. The workshop quotes a total lead time, without a
    // separate production/transit breakdown or a flat fee for every destination.
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'CO' },
      shippingRate: { '@type': 'MonetaryAmount', minValue: 0, maxValue: outsideShipping, currency: 'COP' },
      description: shippingNote,
      deliveryTime: { '@type': 'ShippingDeliveryTime', description: deliveryEstimate },
    },
  };
}

export function selectionFields(url, quote, finish) {
  return {
    offers: physicalOffer(url, quote),
    color: finish.design?.painted ? undefined : finish.design
      ? finish.design.inks.map(([name]) => name).join(' / ') : colorLabel(finish),
  };
}
