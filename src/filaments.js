import { el } from './shared.js';
import { colorLabel, colors, designFor, designLabel, quoteFor, setKey, white } from './finishes.js';
import { fileFor, fileOffer, purchaseUrl } from './purchase.js';
import { paymentAvailable } from './payment-api.js';
import { selectionFields } from './product-offer.js';
import { alternateSale, saleInfo } from './catalog-media.js';

const combinations = [
  ['Marea', [3, 2]], ['Atardecer', [4, 5, 6]], ['Aurora', [1, 3, 2, 0]],
];
export function isStudioPhoto(piece, path) {
  const design = designFor(piece);
  return design?.studio && ['/media/' + design.key + '.webp', ...['perfil', 'reverso', 'detalle']
    .map(angle => '/media/' + design.key + '-' + angle + '.webp')].includes(path);
}
export const hexColors = ({ slots, design }) => design
  ? design.inks.map(([, hex]) => hex) : slots.map((i) => colors[i][1]);

// A search or a carousel can display a different item under the same URL.
// Never transfer that price to the canonical product.
function updateOffer(piece, quote, finish) {
  if (document.getElementById('catalogo').dataset.pieceId !== piece.id) return;
  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script) return;
  const graph = JSON.parse(script.textContent);
  const product = graph['@graph']?.find(item => item['@type'] === 'Product' && item.sku === piece.id);
  if (!product) return;
  Object.assign(product, selectionFields(product.url, quote, finish));
  script.textContent = JSON.stringify(graph).replace(/</g, '\\u003c');
  document.querySelectorAll('meta[property^="product:price:"]').forEach(meta => {
    if (!quote.unitPrice) meta.removeAttribute('content');
    else meta.content = meta.getAttribute('property').endsWith(':amount') ? String(quote.unitPrice) : 'COP';
  });
}

function showSale(container, quote) {
  const line = container.querySelector('.sale-info');
  const info = saleInfo(quote);
  line.replaceChildren();
  if (info) line.append(el('mark', '', info.label), el('s', '', info.before), info.until);
}

// The direct purchase and the WhatsApp link use the same count as the cart button.
export function setOrderQuantity(id, quantity) {
  const buy = document.getElementById(id + '-buy');
  if (!buy.hidden && buy.dataset.selection)
    buy.href = buy.dataset.selection + (quantity > 1 ? '&cantidad=' + quantity : '');
  const contact = document.getElementById(id + '-order');
  if (!contact.dataset.selection) return;
  const link = new URL(contact.dataset.selection);
  if (quantity > 1)
    link.searchParams.set('text', link.searchParams.get('text') + ' Necesito ' + quantity + ' unidades.');
  contact.href = link.href;
}

export function showQuote(id, piece, finish) {
  const quote = quoteFor(piece, finish);
  if (id === 'figure') {
    updateOffer(piece, quote, finish);
    const alternate = document.getElementById('alternate-sale');
    alternate.textContent = alternateSale(piece, finish);
    alternate.hidden = !alternate.textContent;
    alternate.onclick = () => document.getElementById('single-color').click();
  }
  const price = document.getElementById(id + '-price');
  showSale(price, quote);
  price.querySelector('.price-amount').textContent = quote.amount;
  price.querySelector('.price-size').textContent = quote.size;
  price.querySelector('.price-note').textContent = quote.note;
  const contact = document.getElementById(id + '-order');
  contact.href = contact.dataset.selection = quote.href;
  const count = () => Number(document.getElementById(id === 'detail' ? 'detail-qty' : 'key-qty').value) || 1;
  const buy = document.getElementById(id + '-buy');
  const url = purchaseUrl(piece, finish);
  buy.hidden = true;
  buy.removeAttribute('href');
  const caption = contact.querySelector('span:nth-child(2)');
  caption.textContent = setKey(piece) ? 'Cotizar la colección' : 'Cotizar esta pieza';
  if (url) {
    buy.dataset.selection = url;
    paymentAvailable().then(enabled => {
      if (enabled && buy.dataset.selection === url) {
        buy.href = url;
        buy.hidden = false;
        setOrderQuantity(id, count());
        caption.textContent = 'WhatsApp';
      }
    });
  } else delete buy.dataset.selection;
  setOrderQuantity(id, count());
  const offer = document.getElementById(id + '-file');
  const file = fileFor(piece);
  offer.hidden = !file;
  offer.removeAttribute('href');
  if (file) {
    const { info, price } = fileOffer(file);
    offer.querySelector('small').textContent = file.projects ? file.format + ' · ' + file.projects + ' · Sin envío' : info;
    offer.querySelector('b').textContent = price;
    showSale(offer, file);
    offer.href = file.url;
  }
  if (id === 'detail') document.getElementById('detail-finish').textContent = quote.label;
}

export function mountFilaments(container, onChange) {
  const single = container.querySelector('#single-color');
  const mix = container.querySelector('#mix-colors');
  const palette = container.querySelector('#swatches');
  const presets = container.querySelector('#color-presets');
  const help = container.querySelector('#color-help');
  const designed = container.querySelector('#piece-design');
  const legend = container.querySelector('#design-legend');
  let available;
  let finish = white();

  function select(next) {
    show(next);
    onChange(next);
  }
  const swatches = colors.map(([name, hex], i) => {
    const button = el('button', 'filament-chip');
    button.type = 'button';
    button.style.setProperty('--swatch', hex);
    button.title = name;
    button.setAttribute('aria-label', button.title);
    button.onclick = () => {
      if (!finish.mix) return select({ mix: false, slots: [i] });
      const slots = finish.slots.includes(i)
        ? finish.slots.filter((slot) => slot !== i)
        : [...finish.slots, i];
      if (slots.length && slots.length <= 4) select({ mix: true, slots });
    };
    palette.append(button);
    return button;
  });
  const presetButtons = combinations.map(([name, slots]) => {
    const button = el('button', 'filament-preset');
    button.type = 'button';
    const dots = el('span', 'preset-dots');
    dots.setAttribute('aria-hidden', 'true');
    for (const index of slots) {
      const dot = el('i');
      dot.style.backgroundColor = colors[index][1];
      dots.append(dot);
    }
    button.append(dots, name);
    button.title = colorLabel({ slots });
    button.onclick = () => select({ mix: true, slots: [...slots] });
    presets.append(button);
    return button;
  });
  single.onclick = () => select(available?.whiteBaseOnly ? white() : { mix: false, slots: [finish.slots[0]] });
  mix.onclick = () => select({ mix: true, slots: [...finish.slots] });

  designed.onclick = () => {
    if (available && !finish.design) select({ mix: false, slots: finish.slots, design: available });
  };
  function show(next, design = available) {
    available = design;
    const whiteBaseOnly = Boolean(available?.whiteBaseOnly);
    single.textContent = whiteBaseOnly ? 'En blanco' : 'Un color';
    mix.hidden = whiteBaseOnly;
    designed.hidden = !available;
    designed.setAttribute('aria-pressed', String(Boolean(next.design)));
    palette.hidden = whiteBaseOnly || Boolean(next.design);
    designed.textContent = available ? designLabel(available) : '';
    legend.hidden = !next.design || Boolean(next.design.painted);
    legend.replaceChildren();
    if (!legend.hidden) {
      for (const [ink, hex, zone] of next.design.inks) {
        const entry = el('li');
        const chip = el('i');
        chip.style.backgroundColor = hex;
        entry.append(chip, el('strong', '', ink), el('span', '', zone));
        legend.append(entry);
      }
    }
    finish = next;
    single.setAttribute('aria-pressed', String(!finish.mix && !finish.design));
    mix.setAttribute('aria-pressed', String(finish.mix));
    presets.hidden = !finish.mix;
    help.textContent = finish.mix ? 'Elige hasta 4 colores, en orden desde la base.' : '';
    swatches.forEach((b, i) => {
      const position = finish.slots.indexOf(i);
      b.setAttribute('aria-pressed', String(position >= 0));
      b.disabled = finish.mix && position < 0 && finish.slots.length === 4;
      b.textContent = position < 0 ? '' : finish.mix ? String(position + 1) : '✓';
    });
    presetButtons.forEach((b, i) => b.setAttribute('aria-pressed',
      String(combinations[i][1].join() === finish.slots.join())));
    container.querySelector('#finish-name').textContent = finish.design?.name ||
      (whiteBaseOnly ? 'Blanco · Sin diseño' : colorLabel(finish));
  }
  return show;
}
