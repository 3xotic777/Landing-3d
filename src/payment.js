import { setFor, setPhoto } from './sets.js';
import { catalog, el, icons, imageUrl, supabaseUrl, whatsapp } from './shared.js';
import { colors, deliveryWindow, preparationForOrder, formatCOP, isEngineering, pieceKey } from './finishes.js';
import { filamentSheet, orderThumbnail } from './turntable.js';
import { photoDesign } from './photo-design.js';
import { coverImage, imageAlt } from './catalog-media.js';
import { piecePath } from './catalog-paths.js';
import { paymentAvailable, payments } from './payment-api.js';
import { watchPrices } from './live-prices.js';
import { decodeBasket } from './siesta-cart.js';
import { siestaNumber } from './siesta.js';
import { cartMessage, countLabel, decodeCart, encodeCart, isFile, resolveCart } from './cart.js';
import { rememberBasket, syncBasket } from './cart-storage.js';
import { cartDetails, cartImage } from './cart-view.js';
import {
  delivery, departments, fileFor, fingerprint, isAttempt, outsideShipping, resolveItem, statusText,
  totals, validProof,
} from './purchase.js';
import './payment.css';

const $ = id => document.getElementById(id);
const personal = !location.search && location.hash.startsWith('#carrito=');
const query = new URLSearchParams(personal ? location.hash.slice(1) : location.search);
const form = $('purchase');
const fields = form.elements;
const reference = query.get('pedido');
const keyFor = id => 'capa:acceso:' + id;
const lastPurchase = id => 'capa:compra:' + id;
const receiptKey = id => 'capa:productos:' + id;
const kitNote = 'Cada maqueta incluye tres opciones de proyectos 3MF para SPARKX i7, una guía ilustrada y dos pruebas de ajuste. Elige entre marfil, cuatro colores con CFS o un color por tanda. Los detalles finos se pintan a mano.';
const projectNote = 'Cada ZIP incluye el STL, una guía y dos proyectos 3MF para SPARKX i7, uno en marfil y otro a cuatro colores. También incluye una prueba del CFS. El acabado de la foto requiere pintura a mano.';
const help = text => {
  const link = new URL(whatsapp);
  link.searchParams.set('text', text);
  return link.href;
};
icons();

function showBasket({ lines, quantity }, pieces) {
  $('basket-count').textContent = countLabel(quantity);
  $('basket-lines').replaceChildren(...lines.map(line => {
    const row = el('li', 'basket-line');
    const details = el('div');
    const price = el('div', 'basket-line-price');
    if (line.regularPrice > line.unitPrice)
      price.append(el('s', '', formatCOP(line.regularPrice * line.quantity)));
    price.append(el('span', '', line.quantity + ' × ' + formatCOP(line.unitPrice)),
      el('b', '', formatCOP(line.quantity * line.unitPrice)));
    details.append(el('strong', '', line.title), cartDetails(line));
    if (line.size && !isFile(line)) details.append(el('small', 'line-size', line.size));
    details.append(price);
    row.append(cartImage(line, pieces.find(p => p.id === line.pieceId)), details);
    return row;
  }));
}

function showState(title, detail) {
  $('loading').hidden = form.hidden = true;
  $('result').hidden = false;
  $('state').textContent = title;
  $('state-detail').textContent = detail;
  $('help').href = help('Hola, necesito ayuda con mi compra.' + (isAttempt(reference) ? ' Pedido ' + reference : ''));
}

async function prepare() {
  const generic = query.has('carrito');
  const isBasket = generic || query.has('llaveritos');
  if (isBasket) {
    $('return').href = '/#carrito';
    $('return').lastChild.textContent = 'Volver al carrito';
  }
  const config = paymentAvailable();
  const data = await catalog();
  const param = generic ? 'carrito' : 'llaveritos';
  const unambiguous = query.getAll(param).length === 1 && !(generic && query.has('llaveritos')) &&
    !['pieza', 'acabado', 'color'].some(k => query.has(k));
  const lines = unambiguous ? (generic ? decodeCart : decodeBasket)(query.get(param)) : null;
  let basket = lines && resolveCart(lines, data.pieces);
  const piece = isBasket ? null : data.pieces.find(row => row.id === query.get('pieza'));
  if (siestaNumber(piece)) {
    $('return').href = '/llaveritos/';
    $('return').lastChild.textContent = 'Volver a llaveritos';
    return showState('Elige tus llaveritos', 'Elige el modelo, la versión y el acabado en tu carrito antes de pagar.');
  }
  const color = isBasket ? null : query.get('color');
  const variant = generic ? 'cart' : isBasket ? 'siesta' : query.get('acabado');
  const item = isBasket ? null : resolveItem(piece, variant, color);
  if (!item && (!basket || basket.quoted)) {
    showState('Revisa tu selección', isBasket
      ? 'Vuelve a tu carrito y revisa los artículos, los acabados y los precios disponibles.'
      : 'Vuelve al catálogo y selecciona la pieza y el acabado que quieres comprar.');
    return;
  }

  const file = item?.file;
  let quote = item?.quote;
  const hasDownloads = Boolean(file || basket?.digital);
  const digital = hasDownloads && !basket?.physical;
  if (basket) {
    $('kind').textContent = digital ? 'Descargas digitales' : hasDownloads ? 'Piezas impresas y archivos 3D'
      : generic ? 'Impresión 3D por encargo' : 'Llaveritos · Modo Siesta';
    $('single-product').hidden = true;
    $('basket-summary').hidden = false;
    showBasket(basket, data.pieces);
  } else {
    const category = data.sections.find(section => section.id === piece.section_id);
    $('return').href = piecePath(category, piece);
    $('return').lastChild.textContent = setFor(piece) ? 'Volver a la colección' : 'Volver a la pieza';
    $('kind').textContent = digital ? 'Descarga digital' : 'Impresión 3D por encargo';
    $('title').textContent = piece.title;
    $('finish').textContent = quote.label;
    const picture = item.finish?.design || digital ? coverImage(piece)
      : imageUrl(setPhoto(piece, piece.images[0], true));
    if (setFor(piece)) $('image').classList.add('tinted');
    $('image').src = picture;
    $('image').alt = item.finish?.design || digital || setFor(piece) ? imageAlt(piece, picture) : piece.title;
    $('dimensions').textContent = quote.size;
  }
  $('units').hidden = fields.quantity.disabled = digital || isBasket;
  $('delivery').hidden = $('delivery').disabled = digital;
  $('delivery-estimate').hidden = digital;
  const windowForOrder = basket ? deliveryWindow(preparationForOrder(basket.lines, data.pieces)) : quote.delivery;
  $('delivery-estimate').textContent = digital ? '' : windowForOrder.estimate + ' ' + windowForOrder.breakdown;
  $('phone-field').hidden = fields.phone.disabled = digital;
  $('email-field').classList.toggle('wide', digital);
  $('package').hidden = $('digital-notes').hidden = !hasDownloads;
  $('digital-only').hidden = !digital;
  const technical = basket ? basket.lines.some(line => !isFile(line) &&
    isEngineering(data.pieces.find(p => p.id === line.pieceId))) : isEngineering(piece);
  $('technical-note').hidden = digital || !technical;
  $('national-fee').textContent = formatCOP(outsideShipping);
  $('consent-text').textContent = digital
    ? 'Confirmo que mi compra es digital y autorizo el uso de mis datos para gestionar el pago y las descargas.'
    : hasDownloads
      ? 'Confirmo las piezas, los archivos y la dirección de entrega. Autorizo el uso de mis datos para gestionar el pago, el envío y las descargas.'
      : 'Confirmo los acabados, las cantidades y la dirección de entrega. Autorizo el uso de mis datos para gestionar el pago y el envío.';
  if (basket?.digital) {
    $('archive').textContent = basket.digital === 1 ? '1 archivo 3D' : basket.digital + ' archivos 3D';
    const projects = basket.lines.filter(isFile).map(line => data.pieces.find(p => p.id === line.pieceId))
      .filter(p => fileFor(p)?.projects);
    const notes = projects.filter(p => fileFor(p).contents)
      .map(p => p.title + '. ' + fileFor(p).contents);
    for (const kit of [true, false]) {
      const titles = projects.filter(p => !fileFor(p).contents && Boolean(fileFor(p).kit) === kit).map(p => p.title);
      if (titles.length) notes.push(titles.join(' · ') + '. ' + (kit ? kitNote : projectNote));
    }
    const note = notes.join(' ') || 'Cada diseño incluye un ZIP con el modelo y la guía de impresión.';
    $('format-note').textContent = note +
      (digital ? ' Descarga sin gastos de envío.' : ' El envío solo corresponde a las piezas impresas.');
  }
  if (file) {
    try {
      const previous = localStorage.getItem(lastPurchase(piece.id));
      if (isAttempt(previous) && validProof(localStorage.getItem(keyFor(previous)))) {
        $('previous').href = '/pago/?pedido=' + previous;
        $('previous').hidden = false;
      }
    } catch { /* Private browsing may prevent access to prior purchases. */ }
    $('format-note').textContent = file.contents || (file.kit ? kitNote : file.projects ? projectNote
      : file.format === 'STL' ? 'Incluye geometría sin color y una guía de impresión.'
      : 'Incluye STL sin color, 3MF con materiales y una guía de impresión.');
    $('archive').textContent = 'ZIP · ' + file.format + ' · ' +
      (file.bytes / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' MB';
    $('subtotal-label').textContent = 'Archivo digital';
  } else if (!digital) {
    if (color) {
      $('swatch').hidden = false;
      const hex = colors[item.finish.slots[0]][1];
      $('swatch').style.backgroundColor = hex;
      const sheet = filamentSheet(piece.model) || pieceKey(piece);
      if (!setFor(piece) && sheet && !sheet.endsWith('-portada')) {
        orderThumbnail(sheet, [hex]).then(url => {
          $('image').src = url;
          $('image').classList.add('tinted');
        }).catch(() => { /* Keep the catalog image and the selected swatch. */ });
      }
    } else if (item?.finish.design?.photo) {
      photoDesign(item.finish.design).then(url => { $('image').src = url; }).catch(() => {});
    }
    for (const name of departments) fields.department.append(el('option', '', name));
  }

  const requested = query.get('cantidad');
  if (!digital && !isBasket && /^[1-9]\d?$/.test(requested)) fields.quantity.value = requested;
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
    const discount = amounts && (basket ? basket.regular > basket.subtotal : quote.promotion);
    $('regular-row').hidden = $('saving-row').hidden = !discount;
    if (discount) {
      const regular = basket ? basket.regular : quote.regularPrice * quantity;
      $('regular-total').textContent = formatCOP(regular);
      $('saving-label').textContent = quote?.promotion?.percent_off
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
      $('offline-wa').href = help(cartMessage(basket, formatCOP(basket.subtotal)));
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
      const current = resolveCart(lines, data.pieces);
      if (!current || current.quoted) return showState('Revisa tu selección', 'Vuelve al carrito para consultar las opciones disponibles.');
      const changed = current.lines.some((line, i) => line.unitPrice !== basket.lines[i].unitPrice);
      if (changed || current.regular !== basket.regular) {
        basket = current;
        showBasket(basket, data.pieces);
        if (changed) confirmPrice('Cambió el precio de tu selección. Revisa los artículos y el total antes de pagar.');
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
    if (generic) {
      input.cart = encodeCart(lines);
      input.prices = basket.lines.map(line => line.unitPrice);
    } else if (basket) input.lines = lines;
    if (!input.consent) {
      $('payment-error').textContent = 'Revisa el pedido y confirma tu autorización antes de continuar.';
      return;
    }
    const customer = delivery(digital ? { ...input, variant: 'digital' } : input);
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
      if (hasDownloads) {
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
      try {
        const ids = basket ? [...new Set(basket.lines.map(line => line.pieceId))] : [piece.id];
        sessionStorage.setItem(receiptKey(last.id), JSON.stringify(ids));
      } catch { /* Product shortcuts are optional. Never block a checkout. */ }
      if (basket) rememberBasket(last.id, lines);
      if (hasDownloads) {
        try {
          const ids = basket ? basket.lines.filter(isFile).map(line => line.pieceId) : [piece.id];
          for (const id of ids) localStorage.setItem(lastPurchase(id), last.id);
        } catch { /* Key already saved. */ }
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
        quote: basket ? 'Revisa tu carrito. Algún artículo ya no está disponible para compra en línea.'
          : 'Esta opción requiere cotización. Vuelve a la ficha de la pieza.',
        file: 'El archivo no está disponible. No se inició el cobro.',
        limited: 'Espera un minuto antes de reintentar.',
        invalid: 'Revisa los datos del pedido e inténtalo de nuevo.',
      })[error.message] || 'No pudimos abrir Mercado Pago. Prueba de nuevo en un momento.';
    }
  };
}

// These links are just shortcuts, never evidence of payment. Only a paid order
// verified against its line items and the original email can submit a review.
async function receiptLinks() {
  const list = $('purchased-pieces');
  try {
    const ids = JSON.parse(sessionStorage.getItem(receiptKey(reference)));
    if (!Array.isArray(ids) || !ids.length) return;
    const data = await catalog();
    list.replaceChildren();
    for (const id of ids) {
      const piece = data.pieces.find(row => row.id === id);
      if (!piece) continue;
      const link = el('a', '', piece.title + ' ↗');
      link.href = piecePath(data.sections.find(s => s.id === piece.section_id), piece) + '#resenas';
      link.referrerPolicy = 'no-referrer';
      link.onclick = () => {
        try { sessionStorage.setItem('capa:resena:' + id, reference); } catch { /* Enter it by hand. */ }
      };
      list.append(link);
    }
  } catch { /* A receipt still shows its reference on a different device. */ }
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
  $('copy-reference').onclick = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      $('copy-reference-status').textContent = 'Referencia copiada.';
    } catch { $('copy-reference-status').textContent = 'Selecciona la referencia de arriba y cópiala.'; }
  };
  let timer, retry = 0;
  async function refresh() {
    clearTimeout(timer);
    $('check').disabled = true;
    $('download-tools').hidden = true;
    $('paid-reviews').hidden = true;
    try {
      const order = await payments('estado', validProof(proof) ? { reference, proof } : { reference });
      if (order.reference !== reference || !Object.hasOwn(statusText, order.status)) throw new Error();
      syncBasket(order);
      const paid = order.status === 'paid';
      if (paid) {
        $('paid-reviews').hidden = false;
        void receiptLinks();
      }
      const digital = order.kind === 'digital';
      const pending = ['created', 'pending'].includes(order.status);
      const downloads = digital || order.hasDownloads;
      const files = Array.isArray(order.files) ? order.files : [];
      const authorized = paid && validProof(proof) && (order.hasDownloads ? files.length > 0 : digital);
      const shipping = digital ? '' : 'Recibimos tu pedido. ' + deliveryWindow(order.shelf ? 'shelf' : order.preparation).estimate +
        ' Nos pondremos en contacto para coordinar la entrega.';
      const instructions = !downloads ? '' : !authorized
        ? 'Para descargar, abre el enlace privado o vuelve al navegador donde iniciaste la compra. Si necesitas ayuda, escríbenos con la referencia.'
        : files.length > 1 ? 'Tus archivos están listos. Descarga el ZIP de cada diseño y guarda tu enlace privado.'
        : 'Tu archivo está listo. Descomprime el ZIP y abre el modelo en el laminador de tu impresora.';
      const text = {
        paid: [shipping, instructions].filter(Boolean).join(' '),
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
      $('download-tools').hidden = !authorized;
      $('download').hidden = Boolean(files.length);
      $('downloads-list').replaceChildren();
      if (authorized) {
        files.forEach((title, index) => {
          const button = el('button', 'button dark');
          button.type = 'button';
          button.append($('download').firstElementChild.cloneNode(true), 'Descargar ' + title + ' · ZIP');
          button.onclick = () => download(button, index);
          $('downloads-list').append(button);
        });
        if (validProof(fragment)) {
          try { localStorage.setItem(keyFor(reference), proof); } catch { /* The private link still works. */ }
        }
      }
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
  $('download').onclick = () => download($('download'), 0);
  async function download(button, index) {
    button.disabled = true;
    $('download-message').textContent = 'Preparando el archivo…';
    try {
      const { url } = await payments('descarga', { reference, proof, index });
      const link = new URL(url);
      if (link.origin !== new URL(supabaseUrl).origin ||
          !link.pathname.startsWith('/storage/v1/object/sign/print-files/')) throw new Error('invalid');
      const a = el('a');
      a.href = link.href;
      a.rel = 'noreferrer';
      a.download = '';
      a.click();
      $('download-message').textContent = 'Si la descarga no empieza, vuelve a pulsar el botón.';
    } catch (error) {
      $('download-message').textContent = error.message === 'forbidden'
        ? 'El enlace privado no es válido. Escríbenos con tu referencia.'
        : 'No se pudo iniciar la descarga. Comprueba tu pago y vuelve a intentarlo.';
      $('check').hidden = false;
    } finally { button.disabled = false; }
  }
  await refresh();
}

window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
(reference !== null ? result() : prepare()).catch(() => showState('No pudimos cargar tu compra',
  'Actualiza la página o vuelve al catálogo. Si ya pagaste, escríbenos antes de repetir el pago.'));
