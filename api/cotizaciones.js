import { createHash } from 'node:crypto';
import nodemailer from 'nodemailer';
import sharp from 'sharp';
import { imageHint, imageLimit, imageTypes, phoneHint, validPhone } from '../src/quote-rules.js';

const mailbox = 'capa3d@capaco3d.com';
const recent = new Map();
const senders = new Map();
const retention = 10 * 60 * 1000;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };

function reply(status, body, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

// Short-lived limits on each warm instance, without retaining contact details.
function limitReached(request) {
  const now = Date.now();
  for (const [ip, entry] of senders) if (entry.expires <= now) senders.delete(ip);
  const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()
    || request.headers.get('x-real-ip') || 'local';
  let entry = senders.get(ip);
  if (!entry) {
    if (senders.size >= 10000) return true;
    entry = { count: 0, expires: now + retention };
    senders.set(ip, entry);
  }
  return ++entry.count > 8;
}

async function attachmentFor(file) {
  if (!file || (file.name === '' && file.size === 0)) return null;
  if (!imageTypes.includes(file.type) || file.size < 1 || file.size > imageLimit)
    throw new Error('invalid image');
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 64_000_000 });
  const metadata = await image.metadata();
  if (metadata.format !== formats[file.type]) throw new Error('invalid format');
  // Re-encode the visual reference, dropping camera/location metadata.
  const content = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90 }).toBuffer();
  return { filename: 'diseno-de-referencia.webp', content, contentType: 'image/webp' };
}

async function deliver(key, name, phone, attachment) {
  const transport = nodemailer.createTransport({
    host: 'smtp.hostinger.com', port: 465, secure: true,
    auth: { user: mailbox, pass: process.env.COTIZACIONES_SMTP_PASSWORD },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 25000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  const info = await transport.sendMail({
    from: { name: 'Capa a Capa 3D', address: mailbox }, to: mailbox,
    subject: 'Cotización de impresión personalizada · ' + key.slice(0, 8),
    messageId: '<cotizacion-' + key + '@capaco3d.com>',
    text: [
      'Nueva solicitud de cotización desde capaco3d.com.',
      '', 'Nombre: ' + name, 'Celular: ' + phone,
      '', attachment ? 'La imagen de referencia está adjunta.' : 'La persona no adjuntó una imagen.',
    ].join('\n'),
    attachments: attachment ? [attachment] : [],
  });
  if (!info.accepted.includes(mailbox)) throw new Error('recipient not accepted');
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply(405, { error: 'Usa el formulario de cotización.' }, { Allow: 'POST' });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return reply(403, { error: 'Abre el formulario desde el sitio del taller.' });
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;'))
      return reply(415, { error: 'Envía la solicitud desde el formulario.' });
    if (Number(request.headers.get('content-length')) > imageLimit + 65536)
      return reply(413, { error: imageHint });
    let form;
    try { form = await request.formData(); }
    catch { return reply(400, { error: 'No se pudo leer el formulario. Inténtalo otra vez.' }); }
    const name = form.get('name'), phone = form.get('phone'), id = form.get('requestId');
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name))
      return reply(422, { error: 'Escribe un nombre válido de hasta 100 caracteres.' });
    if (typeof phone !== 'string' || !validPhone(phone.trim())) return reply(422, { error: phoneHint });
    if (typeof id !== 'string' || !uuid.test(id)) return reply(400, { error: 'Recarga el formulario e inténtalo otra vez.' });
    if (limitReached(request)) return reply(429, { error: 'Has enviado varias solicitudes. Intenta de nuevo en diez minutos.' }, { 'Retry-After': '600' });
    let attachment;
    try { attachment = await attachmentFor(form.get('design')); }
    catch { return reply(422, { error: imageHint }); }
    const unavailable = () => reply(503, { error: 'No pudimos enviar la solicitud. Inténtalo de nuevo o escríbenos por WhatsApp.' });
    if (!process.env.COTIZACIONES_SMTP_PASSWORD) return unavailable();
    const key = createHash('sha256').update(JSON.stringify([id, name.trim(), phone.trim()])).update(attachment?.content || '').digest('hex');
    const now = Date.now();
    for (const [k, entry] of recent) if (entry.expires <= now) recent.delete(k);
    let pending = recent.get(key);
    if (!pending) {
      pending = { expires: now + retention, delivery: deliver(key, name.trim(), phone.trim(), attachment) };
      recent.set(key, pending);
    }
    try {
      await pending.delivery;
      return reply(200, { received: true });
    } catch (err) {
      recent.delete(key);
      console.error('Falló la entrega de cotización', err.code || 'SMTP', err.responseCode || '');
      return unavailable();
    }
  },
};
