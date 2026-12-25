import { db, el } from './shared.js';
import { payments } from './payment-api.js';
import { statusText } from './purchase.js';
import { formatCOP } from './finishes.js';
import { cartLabel, isFile } from './cart.js';

const $ = id => document.getElementById(id);
const date = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short',
});
const pageSize = 25;
const columns = 'id,created_at,kind,title,finish,size,unit_price,quantity,shipping,total,customer,mp_order_id,status';

function orderEntry(row) {
  const card = el('details', 'purchase-row');
  const head = el('summary');
  const status = el('b');
  function setStatus(value) {
    status.textContent = statusText[value];
    status.className = value === 'paid' ? 'paid' : '';
  }
  setStatus(row.status);
  const digital = row.kind === 'digital';
  const items = Array.isArray(row.items) && row.items.length ? row.items : null;
  // Mixed prices are billed as a single set. Show the actual number to prepare.
  const quantity = items ? items.reduce((count, item) => count + item.quantity, 0) : row.quantity;
  const label = items?.length > 1 && items[0].label ? row.finish : quantity + ' × ' + row.title;
  head.append(status, el('strong', '', label + ' · ' + formatCOP(row.total)),
    el('br'), el('small', '', date.format(new Date(row.created_at)) + ' · ' + (label === row.finish ? row.title : row.finish)));
  card.append(head);
  const line = text => card.append(el('p', '', text));
  const { name, phone, email, address, city, department } = row.customer;
  line([name, email, phone].filter(Boolean).join(' · '));
  if (digital) line('Descarga digital sin envío.');
  else line([address, city, city !== department && department].filter(Boolean).join(' · '));
  if (items) {
    for (const item of items) {
      const entry = el('p');
      entry.append(el('strong', '', item.quantity + ' × ' + item.title),
        ' · ' + [cartLabel(item), !isFile(item) && item.size,
          item.quantity > 1 && formatCOP(item.unitPrice) + ' c/u',
          formatCOP(item.unitPrice * item.quantity)].filter(Boolean).join(' · '));
      card.append(entry);
    }
    if (!digital) line('Subtotal ' + formatCOP(row.total - row.shipping) + ' · Envío ' +
      (row.shipping ? formatCOP(row.shipping) : 'gratis'));
  } else if (!digital) {
    line(row.size + ' · ' + formatCOP(row.unit_price) + ' por unidad · Envío ' +
      (row.shipping ? formatCOP(row.shipping) : 'gratis'));
  }
  line('Referencia ' + row.id);
  line('Mercado Pago · ' + row.mp_order_id);
  const refresh = el('button', 'soft', 'Verificar con Mercado Pago');
  refresh.onclick = async () => {
    refresh.disabled = true;
    try {
      const result = await payments('estado', { reference: row.id });
      setStatus(result.status);
      refresh.textContent = 'Estado verificado · Volver a consultar';
    } catch {
      refresh.textContent = 'No se pudo verificar · Reintentar';
    } finally { refresh.disabled = false; }
  };
  card.append(refresh);
  return card;
}

export function orderPanel() {
  let page = 0, version = 0;
  const list = $('order-list');
  const prev = $('prev-orders');
  const next = $('next-orders');
  function clear() {
    version++;
    list.replaceChildren();
    prev.hidden = next.hidden = true;
  }
  async function load(index) {
    clear();
    const current = version;
    list.textContent = 'Consultando pedidos…';
    const from = index * pageSize;
    const fetchPage = fields => db.from('shop_orders').select(fields)
      .order('created_at', { ascending: false }).order('id').range(from, from + pageSize);
    let { data, error } = await fetchPage(columns + ',items');
    // An installation still running the previous schema can show ordinary orders.
    if (current === version && ['42703', 'PGRST204'].includes(error?.code) && /\bitems\b/.test(error.message))
      ({ data, error } = await fetchPage(columns));
    if (current !== version) return;
    if (error) {
      list.textContent = 'No pudimos leer los pedidos. Actualiza para volver a intentarlo.';
      prev.hidden = !index;
      return;
    }
    page = index;
    list.replaceChildren(...data.slice(0, pageSize).map(orderEntry));
    if (!data.length) list.textContent = 'Todavía no hay pedidos.';
    prev.hidden = !page;
    next.hidden = data.length <= pageSize;
  }
  $('reload-orders').onclick = () => load(0);
  prev.onclick = () => load(Math.max(0, page - 1));
  next.onclick = () => load(page + 1);
  db.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') clear(); });
  return { open: () => load(0), clear };
}
