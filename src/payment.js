import { catalog, el, icons, imageUrl, supabaseUrl, whatsapp } from './shared.js';
import { colors, deliveryEstimate, formatCOP, isEngineering, pieceKey } from './finishes.js';
import { filamentSheet, orderThumbnail } from './turntable.js';
import { photoDesign } from './photo-design.js';
import { coverImage, imageAlt } from './catalog-media.js';
import { piecePath } from './catalog-paths.js';
import { paymentAvailable, payments } from './payment-api.js';
import { watchPrices } from './live-prices.js';
import { decodeBasket, encodeBasket, lineAmount, lineLabel, resolveBasket } from './siesta-cart.js';
import { siestaImage, siestaNumber } from './siesta.js';
import {
  delivery, departments, fingerprint, isAttempt, outsideShipping, resolveItem, statusText,
  totals, validProof,
} from './purchase.js';
import './payment.css';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const form = $('purchase');
const fields = form.elements;
const reference = query.get('pedido');
const keyFor = id => 'capa:acceso:' + id;
const lastPurchase = id => 'capa:compra:' + id;
const basketKey = 'capa:llaveritos';
const orderBasket = id => basketKey + ':' + id;
const help = text => {
  const link = new URL(whatsapp);
  link.searchParams.set('text', text);
  return link.href;
};
icons();

function showBasket({ lines, quantity }) {
  $('basket-count').textContent = quantity === 1 ? '1 llaverito' : quantity + ' llaveritos';
  $('basket-lines').replaceChildren(...lines.map(line => {
    const row = el('li', 'basket-line');
    const image = el('img');
    image.src = siestaImage(line.number, line.fixed, line.white);
    image.alt = '';
    image.loading = 'lazy';
    const details = el('div');
    const price = el('div', 'basket-line-price');
    price.append(el('span', '', line.quantity + ' × ' + formatCOP(line.unitPrice)),
      el('b', '', formatCOP(lineAmount(line))));
    details.append(el('strong', '', line.title), el('small', '', lineLabel(line)), price);
    row.append(image, details);
    return row;
  }));
}

function rememberBasket(id, lines) {
  try {
    const encoded = encodeBasket(lines);
    if (encoded && localStorage.getItem(basketKey) === encoded)
      localStorage.setItem(orderBasket(id), encoded);
  } catch { /* Storage is optional for physical orders. */ }
}

// Keep pending baskets and edits made in another tab. Consume a receipt at most once.
function syncBasket(order) {
  if (order.kind !== 'physical' || !['paid', 'failed', 'canceled', 'refunded'].includes(order.status)) return;
  try {
    const key = orderBasket(order.reference);
    const paidBasket = localStorage.getItem(key);
    if (!paidBasket) return;
    if (order.status === 'paid' && localStorage.getItem(basketKey) === paidBasket)
      localStorage.removeItem(basketKey);
    localStorage.removeItem(key);
  } catch { /* Never hide a confirmed payment because storage is blocked. */ }
}

function showState(title, detail) {
  $('loading').hidden = form.hidden = true;
  $('result').hidden = false;
  $('state').textContent = title;
  $('state-detail').textContent = detail;
  $('help').href = help('Hola, necesito ayuda con mi compra.' + (isAttempt(reference) ? ' Pedido ' + reference : ''));
}

async function prepare() {
  const isBasket = query.has('llaveritos');
  if (isBasket) {
    $('return').href = '/llaveritos/';
    $('return').lastChild.textContent = 'Volver a llaveritos';
  }
  const config = paymentAvailable();
  const data = await catalog();
  const lines = isBasket && query.getAll('llaveritos').length === 1 && !query.has('pieza') &&
    !query.has('acabado') && !query.has('color') ? decodeBasket(query.get('llaveritos')) : null;
  let basket = lines && resolveBasket(lines, data.pieces);
  const piece = isBasket ? null : data.pieces.find(row => row.id === query.get('pieza'));
  if (siestaNumber(piece)) {
    $('return').href = '/llaveritos/';
    $('return').lastChild.textContent = 'Volver a llaveritos';
    return showState('Elige tus llaveritos', 'Elige el modelo, la versión y el acabado en tu carrito antes de pagar.');
  }
  const color = isBasket ? null : query.get('color');
  const variant = isBasket ? 'siesta' : query.get('acabado');
  const item = isBasket ? null : resolveItem(piece, variant, color);
  if (!item && !basket) {
    showState('Revisa tu selección', isBasket
      ? 'Vuelve a los llaveritos y revisa los modelos, los acabados y las cantidades de tu carrito.'
      : 'Vuelve al catálogo y selecciona la pieza y el acabado que quieres comprar.');
    return;
  }

  const file = item?.file;
  let quote = item?.quote;
  const digital = Boolean(file);
  if (basket) {
    $('kind').textContent = 'Llaveritos · Modo Siesta';
    $('single-product').hidden = true;
    $('basket-summary').hidden = false;
    showBasket(basket);
  } else {
    const category = data.sections.find(section => section.id === piece.section_id);
    $('return').href = piecePath(category, piece);
    $('return').lastChild.textContent = 'Volver a la pieza';
    $('kind').textContent = digital ? 'Descarga digital' : 'Impresión 3D por encargo';
    $('title').textContent = piece.title;
    $('finish').textContent = quote.label;
    $('image').src = item.finish?.design || digital ? coverImage(piece) : imageUrl(piece.images[0]);
    $('image').alt = item.finish?.design || digital ? imageAlt(piece) : piece.title;
    $('dimensions').textContent = quote.size;
  }
  $('units').hidden = fields.quantity.disabled = digital || isBasket;
  $('delivery').hidden = $('delivery').disabled = digital;
  $('delivery-estimate').hidden = digital;
  $('delivery-estimate').textContent = digital ? '' : deliveryEstimate;
  $('phone-field').hidden = fields.phone.disabled = digital;
  $('email-field').classList.toggle('wide', digital);
  $('package').hidden = $('digital-notes').hidden = !digital;
  $('technical-note').hidden = digital || !isEngineering(piece);
  $('national-fee').textContent = formatCOP(outsideShipping);
  $('consent-text').textContent = digital
    ? 'Entiendo que compro un archivo para imprimir y autorizo el uso de mis datos para gestionar la compra y el acceso a la descarga.'
    : isBasket
      ? 'Confirmo los llaveritos, sus acabados, las cantidades y la dirección de entrega. Autorizo el uso de mis datos para gestionar el pago y el envío.'
      : 'Confirmo el acabado y la dirección de entrega y autorizo el uso de mis datos para gestionar el pago y el envío.';
  if (digital) {
    try {
      const previous = localStorage.getItem(lastPurchase(piece.id));
      if (isAttempt(previous) && validProof(localStorage.getItem(keyFor(previous)))) {
        $('previous').href = '/pago/?pedido=' + previous;
        $('previous').hidden = false;
      }
    } catch { /* Private browsing may prevent access to prior purchases. */ }
    $('format-note').textContent = file.format === 'STL' ? 'Incluye geometría sin color y una guía de impresión.'
      : 'Incluye STL sin color, 3MF con materiales y una guía de impresión.';
    $('archive').textContent = 'ZIP · ' + file.format + ' · ' +
      (file.bytes / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' MB';
    $('subtotal-label').textContent = 'Archivo digital';
  } else {
    if (color) {
      $('swatch').hidden = false;
      const hex = colors[item.finish.slots[0]][1];
      $('swatch').style.backgroundColor = hex;
      const sheet = filamentSheet(piece.model) || pieceKey(piece);
      if (sheet && !sheet.endsWith('-portada')) {
        orderThumbnail(sheet, hex).then(url => {
          $('image').src = url;
          $('image').classList.add('tinted');
        }).catch(() => { /* Keep the catalog image and the selected swatch. */ });
      }
    } else if (item?.finish.design?.photo) {
      photoDesign(item.finish.design).then(url => { $('image').src = url; }).catch(() => {});
    }
    for (const name of departments) fields.department.append(el('option', '', name));
  }

  const count = () => basket ? basket.quantity : digital ? 1 : fields.quantity.valueAsNumber;
  const zone = () => digital ? 'digital' : fields.zone.value;
  // Shipping applies once to the complete group, regardless of its number of models.
  const amountsFor = (quantity, destination) => basket
    ? totals(basket.subtotal, 1, destination)
    : totals(quote.unitPrice, quantity, destination);
  function update() {
    const quantity = count();
    const outside = zone() === 'national';
    document.querySelectorAll('.outside').forEach(label => {
      label.hidden = !outside;
      label.querySelector('input,select').disabled = !outside;
    });
    const amounts = amountsFor(quantity, zone() || 'bogota');
    $('minus').disabled = !(quantity > 1);
    $('plus').disabled = !(quantity < 99);
    const discount = quote?.promotion && amounts;
    $('regular-row').hidden = $('saving-row').hidden = !discount;
    if (discount) {
      const regular = quote.regularPrice * quantity;
      $('regular-total').textContent = formatCOP(regular);
      $('saving-label').textContent = quote.promotion.percent_off
        ? 'Descuento del ' + quote.promotion.percent_off + ' %' : 'Descuento';
      $('saving').textContent = '−' + formatCOP(regular - amounts.subtotal);
    }
    $('subtotal').textContent = amounts ? formatCOP(amounts.subtotal) : '—';
    $('shipping').textContent = digital ? 'No aplica' : !zone() ? 'Elige el destino' :
      outside ? formatCOP(outsideShipping) : 'Gratis';
    $('total').textContent = amounts && zone() ? formatCOP(amounts.total) : '—';
    $('payment-error').textContent = '';
  }
  $('minus').onclick = () => { fields.quantity.stepDown(); update(); };
  $('plus').onclick = () => { fields.quantity.stepUp(); update(); };
  form.oninput = update;
  update();
  $('loading').hidden = true;
  form.hidden = false;
  const active = await config;
  if (!active) {
    $('offline').hidden = false;
    $('offline-text').textContent = digital
      ? 'Todavía no se puede pagar ni descargar desde la tienda. Puedes consultarnos por este archivo.'
      : 'Por ahora puedes coordinar el pedido por WhatsApp. El envío es gratis en Bogotá y cuesta $10.000 en el resto de Colombia.';
    if (basket) {
      const selection = basket.lines.map(line => line.quantity + ' × ' + line.title + ' · ' + lineLabel(line));
      $('offline-wa').href = help('Hola, quiero pedir estos llaveritos de Modo Siesta.\n' + selection.join('\n') +
        '\nSubtotal de ' + formatCOP(basket.subtotal) + ' antes del envío.');
    } else {
      $('offline-wa').href = digital ? help('Hola, me interesa comprar solo el archivo de «' +
        piece.title + '» en ' + file.format + ' por ' + quote.amount + '.') : quote.href;
    }
    $('units').hidden = true;
    $('shipping-row').hidden = !digital;
    if (!digital) {
      if (!basket) $('subtotal-label').textContent = 'Precio por unidad';
      $('total').parentElement.hidden = true;
    }
    return;
  }
  $('fields').disabled = $('fields').hidden = false;
  let last, busy = false;
  const watched = basket ? data.pieces.filter(p => basket.lines.some(line => line.pieceId === p.id)) : [piece];
  function confirmPrice(message) {
    last = null;
    fields.consent.checked = false;
    $('price-notice').hidden = false;
    $('price-notice').textContent = message;
  }
  const refreshPrices = watchPrices(watched, () => {
    if (busy) return;
    if (basket) {
      const current = resolveBasket(lines, data.pieces);
      if (!current) return showState('Revisa tu selección', 'Vuelve a los llaveritos para consultar las opciones disponibles.');
      if (current.lines.some((line, i) => line.unitPrice !== basket.lines[i].unitPrice)) {
        basket = current;
        showBasket(basket);
        confirmPrice('Cambió el precio de tu selección. Revisa los llaveritos y el total antes de pagar.');
        update();
      }
      return;
    }
    const current = resolveItem(piece, variant, color);
    if (!current) return showState('Revisa tu selección', 'Vuelve a la ficha para consultar el precio vigente.');
    const changed = current.quote.unitPrice !== quote.unitPrice;
    const detailsChanged = current.quote.regularPrice !== quote.regularPrice ||
      current.quote.promotion?.percent_off !== quote.promotion?.percent_off;
    quote = current.quote;
    if (changed) confirmPrice('El precio cambió a ' + quote.amount + ' por unidad. Revisa el total antes de pagar.');
    if (changed || detailsChanged) update();
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const quantity = count();
    const amounts = amountsFor(quantity, zone());
    const input = {
      ...Object.fromEntries(new FormData(form)), quantity, zone: zone(), variant, color,
      consent: fields.consent.checked, pieceId: basket ? basket.lines[0].pieceId : piece.id,
      expectedTotal: amounts?.total,
    };
    if (basket) input.lines = lines;
    if (!input.consent) {
      $('payment-error').textContent = 'Revisa el pedido y confirma tu autorización antes de continuar.';
      return;
    }
    const customer = delivery(input);
    if (!customer || !amounts) {
      $('payment-error').textContent = digital ? 'Revisa el nombre y el correo electrónico.'
        : 'Revisa tus datos. Si la entrega es en Bogotá, selecciona Bogotá D.C.';
      return;
    }
    busy = true;
    $('fields').disabled = fields.quantity.disabled = $('minus').disabled = $('plus').disabled = true;
    $('pay-text').textContent = 'Preparando el pago…';
    try {
      const identity = await fingerprint(JSON.stringify(basket ? [input, basket.lines] : input));
      if (last?.identity !== identity) {
        last = { identity, id: crypto.randomUUID() };
        try {
          const saved = JSON.parse(sessionStorage.getItem('capa:intento'));
          if (saved?.identity === identity && isAttempt(saved.id) && Date.now() - saved.when < 900000) last = saved;
          sessionStorage.setItem('capa:intento', JSON.stringify({ ...last, when: Date.now() }));
        } catch { /* An in-memory id still covers retries on this page. */ }
      }
      input.attempt = last.id;
      if (digital) {
        try {
          const key = keyFor(last.id);
          let proof = localStorage.getItem(key);
          if (!validProof(proof)) {
            proof = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
            localStorage.setItem(key, proof);
          }
          if (localStorage.getItem(key) !== proof) throw new Error();
          input.claimHash = await fingerprint(proof);
        } catch { throw new Error('storage'); }
      }
      const response = await payments('checkout', input);
      if (response.reference !== last.id) throw new Error('reference');
      if (basket) rememberBasket(last.id, lines);
      if (digital) {
        try { localStorage.setItem(lastPurchase(piece.id), last.id); } catch { /* Key already saved. */ }
      }
      if (response.checkout) {
        const link = new URL(response.checkout);
        if (link.origin !== 'https://www.mercadopago.com.co' || !link.pathname.startsWith('/checkout/'))
          throw new Error('provider');
        location.assign(link.href);
      } else location.assign('/pago/?pedido=' + last.id);
    } catch (error) {
      busy = false;
      $('fields').disabled = false;
      fields.quantity.disabled = digital || isBasket;
      update();
      $('pay-text').textContent = 'Pagar con Mercado Pago';
      if (error.message === 'price') {
        fields.consent.checked = false;
        await refreshPrices();
      }
      $('payment-error').textContent = ({
        storage: 'Permite que esta página guarde tu acceso a la descarga en este navegador antes de pagar.',
        price: 'El importe cambió. Revisa el total actualizado antes de volver a intentar el pago.',
        quote: basket ? 'Revisa tu carrito. Algún llaverito ya no está disponible para compra en línea.'
          : 'Esta opción requiere cotización. Vuelve a la ficha de la pieza.',
        file: 'El archivo no está disponible. No se inició el cobro.',
        limited: 'Espera un minuto antes de reintentar.',
        invalid: 'Revisa los datos del pedido e inténtalo de nuevo.',
      })[error.message] || 'No pudimos abrir Mercado Pago. Prueba de nuevo en un momento.';
    }
  };
}

async function result() {
  if (!isAttempt(reference)) return showState('Pedido inválido', 'Comprueba el enlace de tu pedido.');
  const fragment = new URLSearchParams(location.hash.slice(1)).get('clave');
  const relative = '/pago/?pedido=' + reference;
  history.replaceState(null, '', relative);
  let proof = fragment;
  try {
    if (!validProof(proof)) proof = localStorage.getItem(keyFor(reference));
    if (JSON.parse(sessionStorage.getItem('capa:intento'))?.id === reference)
      sessionStorage.removeItem('capa:intento');
  } catch { /* A private link can be opened without browser storage. */ }
  $('ref').textContent = 'Referencia ' + reference;
  let timer, retry = 0;
  async function refresh() {
    clearTimeout(timer);
    $('check').disabled = true;
    $('download-tools').hidden = true;
    try {
      const order = await payments('estado', { reference });
      if (order.reference !== reference || !Object.hasOwn(statusText, order.status)) throw new Error();
      syncBasket(order);
      const paid = order.status === 'paid';
      const digital = order.kind === 'digital';
      const pending = ['created', 'pending'].includes(order.status);
      const text = {
        paid: digital ? validProof(proof)
          ? 'Tu archivo está listo. Descomprime el ZIP y abre el modelo en el laminador de tu impresora.'
          : 'Vuelve al navegador con el que iniciaste la compra o usa tu enlace privado. Si no lo tienes, escríbenos con la referencia.'
          : 'Recibimos tu pedido. ' + deliveryEstimate + ' Nos pondremos en contacto para coordinar la entrega.',
        created: 'Mercado Pago aún no confirma el cobro. Si ya pagaste, espera la confirmación antes de volver a intentarlo.',
        pending: 'Mercado Pago está verificando tu pago. Conserva esta página para consultar el resultado.',
        failed: 'No se aprobó el cobro. Puedes volver al catálogo y elegir otro medio de pago.',
        canceled: 'Este pedido ya no admite pagos. Puedes iniciar otra compra desde el catálogo.',
        partial: 'Mercado Pago informa una devolución parcial. Escríbenos si tienes dudas.',
        refunded: 'Mercado Pago confirma la devolución del pago.',
        review: 'Necesitamos revisar este pago. Escríbenos con la referencia antes de volver a pagar.',
      }[order.status];
      showState(statusText[order.status], text);
      $('order-title').textContent = order.title + ' · ' + formatCOP(order.total);
      $('download-tools').hidden = !paid || !digital || !validProof(proof);
      $('check').hidden = !pending && order.status !== 'review';
      if (pending && retry++ < 9) timer = setTimeout(refresh, 10000);
    } catch {
      showState('Consulta pendiente', 'No pudimos confirmar el estado de tu pedido. Si ya pagaste, consulta otra vez antes de repetir el pago.');
      $('check').hidden = false;
    } finally { $('check').disabled = false; }
  }
  $('check').onclick = refresh;
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + relative + '#clave=' + proof);
      $('download-message').textContent = 'Enlace copiado. Guárdalo en un lugar privado.';
    } catch { $('download-message').textContent = 'Permite copiar al portapapeles en este navegador y vuelve a intentarlo.'; }
  };
  $('download').onclick = async () => {
    $('download').disabled = true;
    $('download-message').textContent = 'Preparando el archivo…';
    try {
      const { url } = await payments('descarga', { reference, proof });
      const link = new URL(url);
      if (link.origin !== new URL(supabaseUrl).origin ||
          !link.pathname.startsWith('/storage/v1/object/sign/print-files/')) throw new Error('invalid');
      const a = el('a');
      a.href = link.href;
      a.rel = 'noreferrer';
      a.download = '';
      a.click();
      $('download-message').textContent = 'Si la descarga no empieza, vuelve a pulsar el botón.';
      if (validProof(fragment)) {
        try { localStorage.setItem(keyFor(reference), proof); } catch { /* The saved private link still works. */ }
      }
    } catch (error) {
      $('download-message').textContent = error.message === 'forbidden'
        ? 'El enlace privado no es válido. Escríbenos con tu referencia.'
        : 'No se pudo iniciar la descarga. Comprueba tu pago y vuelve a intentarlo.';
      $('check').hidden = false;
    } finally { $('download').disabled = false; }
  };
  await refresh();
}

window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
(reference !== null ? result() : prepare()).catch(() => showState('No pudimos cargar tu compra',
  'Actualiza la página o vuelve al catálogo. Si ya pagaste, escríbenos antes de repetir el pago.'));
