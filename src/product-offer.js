import { colorLabel, deliveryWindow, shippingNote } from './finishes.js';
import { outsideShipping } from './purchase.js';

const days = (minValue, maxValue) => ({ '@type': 'QuantitativeValue', minValue, maxValue, unitCode: 'DAY' });
export const policyLink = 'https://capaco3d.com/devoluciones/';
export const workshopPolicy = {
  '@type': 'MerchantReturnPolicy', merchantReturnLink: policyLink,
};

// The five calendar days describe the workshop's defect-return service. The
// statutory warranty and any applicable withdrawal rights are separate.
const defectReturns = {
  ...workshopPolicy, applicableCountry: 'CO', returnPolicyCountry: 'CO',
  name: 'Devoluciones por defectos de fabricación',
  description: 'Reporta defectos de impresión o pintura en los 5 días calendario siguientes a la entrega. ' +
    'Reparación gratuita y, si no es posible, reposición o reembolso. Se conservan la garantía legal y el retracto cuando aplique.',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: 5, returnMethod: 'https://schema.org/ReturnByMail',
  itemDefectReturnFees: 'https://schema.org/FreeReturn',
  customerRemorseReturnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
};

// One physical selection per canonical product page. The cheaper digital download
// is a separate purchase, never a lower bound for the price of a printed object.
export function physicalOffer(url, quote) {
  if (!Number.isSafeInteger(quote.unitPrice) || quote.unitPrice <= 0) return;
  const delivery = quote.delivery ?? deliveryWindow();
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
    hasMerchantReturnPolicy: defectReturns,
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'CO' },
      shippingRate: { '@type': 'MonetaryAmount', minValue: 0, maxValue: outsideShipping, currency: 'COP' },
      description: shippingNote,
      deliveryTime: {
        '@type': 'ShippingDeliveryTime', description: delivery.estimate,
        handlingTime: days(...delivery.preparation), transitTime: days(...delivery.transit),
      },
    },
  };
}

export function selectionFields(url, quote, finish) {
  return {
    offers: physicalOffer(url, quote),
    color: quote.variant === 'name' ? 'Dos colores a elección' : finish.design?.painted ? undefined : finish.design
      ? finish.design.inks.map(([name]) => name).join(' / ') : colorLabel(finish),
  };
}
