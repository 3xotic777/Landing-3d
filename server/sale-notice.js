import { supabaseUrl, publishableKey } from '../src/catalog-data.js';

const format = new Intl.NumberFormat('es-CO');
const line = value => value.replace(/[\r\n\t]+/g, ' ').trim();
const endpoint = supabaseUrl + '/functions/v1/aviso-venta';
const ordersUrl = 'https://capaco3d.com/admin/#pedidos';
const result = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export function saleMail(notice) {
  if (notice?.test === true && !notice.sale) {
    return {
      subject: '[PRUEBA] Avisos de ventas de Capa a Capa 3D',
      messageId: '<prueba-avisos-venta@capaco3d.com>',
      text: [
        'Este es un correo de prueba de capaco3d.com.',
        'No se creó ningún pedido ni se realizó ningún cobro.',
        '', 'Cuando Mercado Pago confirme una compra, recibirás aquí la pieza, el acabado, la cantidad y el total.',
        'Los datos del comprador y los detalles de entrega se consultan en el panel de Pedidos.',
        '', ordersUrl,
      ].join('\n'),
    };
  }
  const s = notice?.sale;
  if (!s || typeof s.id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s.id)
      || !['physical', 'digital'].includes(s.kind)
      || typeof s.title !== 'string' || !s.title.trim() || typeof s.finish !== 'string'
      || !Number.isSafeInteger(s.total) || s.total <= 0 || !Number.isInteger(s.quantity) || s.quantity < 1 || s.quantity > 99)
    throw new Error('invalid sale');
  const digital = s.kind === 'digital';
  const money = value => '$' + format.format(value) + ' COP';
  const total = money(s.total);
  const detail = [];
  let subject = digital ? 'Archivo 3D' : 'Pieza impresa';
  if (s.items) {
    if (!Array.isArray(s.items) || !s.items.length || s.items.length > 80) throw new Error('invalid items');
    let quantity = 0, downloads = 0, subtotal = 0;
    for (const item of s.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || !Number.isSafeInteger(item.unitPrice) ||
          item.unitPrice <= 0 || typeof item.digital !== 'boolean' || (item.digital && item.quantity !== 1))
        throw new Error('invalid item');
      quantity += item.quantity;
      if (item.digital) downloads++;
      const amount = item.quantity * item.unitPrice;
      subtotal += amount;
      detail.push(item.quantity + ' × ' + line(item.title) + ' · ' + line(item.label) + ' · ' + money(amount));
    }
    if (quantity !== s.quantity || (downloads === quantity) !== digital || subtotal > s.total)
      throw new Error('invalid sale total');
    const printed = quantity - downloads;
    const label = [printed && (printed === 1 ? '1 pieza impresa' : printed + ' piezas impresas'),
      downloads && (downloads === 1 ? '1 archivo 3D' : downloads + ' archivos 3D')].filter(Boolean).join(' · ');
    subject = label;
    detail.unshift(label, '');
    if (printed) detail.push('', 'Envío · ' + (subtotal === s.total ? 'Gratis' : money(s.total - subtotal)));
  } else {
    detail.push('Pieza · ' + line(s.title), (digital ? 'Formato · ' : 'Acabado · ') + line(s.finish),
      'Cantidad · ' + s.quantity);
  }
  return {
    subject: 'Compra aprobada · ' + subject + ' · ' + total,
    messageId: '<venta-' + s.id + '@capaco3d.com>',
    text: [
      'Mercado Pago confirmó el pago de un pedido de Capa a Capa 3D.',
      '', ...detail,
      'Total pagado · ' + total, 'Referencia · ' + s.id,
      '', digital ? 'Es una descarga digital. No requiere envío.'
        : 'Antes de imprimir y despachar, revisa el estado y los datos de entrega en Pedidos.',
      '', 'Abrir el panel de Pedidos', ordersUrl,
    ].join('\n'),
  };
}

async function exchange(ticket, action) {
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', cache: 'no-store',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket, action }), signal: AbortSignal.timeout(8000),
  });
  if (response.status === 403) return null;
  if (!response.ok) throw new Error('notification service');
  return response.json();
}

export function saleNoticeHandler(send, check = exchange) {
  return async request => {
    if (request.method !== 'POST') return result(405);
    if (!request.headers.get('content-type')?.startsWith('application/json') ||
        Number(request.headers.get('content-length')) > 512) return result(400);
    const body = await request.json().catch(() => null);
    if (typeof body?.ticket !== 'string' || !/^[0-9a-f]{64}$/.test(body.ticket) || Object.keys(body).length !== 1)
      return result(400);
    const { ticket } = body;
    let outcome = 'failed';
    try {
      const notice = await check(ticket, 'claim');
      if (!notice) return result(403);
      const message = saleMail(notice);
      // An ambiguous SMTP completion must never lead to a second automatic send.
      outcome = 'uncertain';
      await send(message);
      outcome = 'sent';
    } catch (err) {
      if (err?.responseCode >= 400 || ['EAUTH', 'EDNS', 'ECONNECTION'].includes(err?.code)) outcome = 'failed';
      console.error('No se completó el aviso de venta', outcome);
    }
    try {
      const saved = await check(ticket, outcome);
      if (!saved?.ok) return result(503);
    } catch {
      console.error('No se confirmó el estado del aviso de venta');
      return result(503);
    }
    return result(outcome === 'sent' ? 204 : 502);
  };
}
