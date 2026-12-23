import nodemailer from 'nodemailer';

const mailbox = 'capa3d@capaco3d.com';

// Recipient and sender are fixed on the server, never accepted from a request.
export async function sendWorkshopMail({ subject, messageId, text, attachments = [] }) {
  if (!process.env.COTIZACIONES_SMTP_PASSWORD) throw new Error('smtp not configured');
  const transport = nodemailer.createTransport({
    host: 'smtp.hostinger.com', port: 465, secure: true,
    auth: { user: mailbox, pass: process.env.COTIZACIONES_SMTP_PASSWORD },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 25000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  const info = await transport.sendMail({
    from: { name: 'Capa a Capa 3D', address: mailbox }, to: mailbox,
    subject, messageId, text, attachments,
  });
  if (!info.accepted.includes(mailbox)) throw new Error('recipient not accepted');
}
