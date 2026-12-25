import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoticeHandler } from '../supabase/functions/aviso-venta/notice.js';
import { saleMail, saleNoticeHandler } from '../server/sale-notice.js';

const ticket = 'f'.repeat(64);
const make = (data, method = 'POST') => new Request('https://example.invalid/', {
  method, headers: { 'Content-Type': 'application/json' },
  body: method === 'POST' ? JSON.stringify(data) : undefined,
});
const sample = {
  id: '55555555-5555-4555-b555-555555555555', title: 'Soporte NEMA 17',
  finish: 'Un color · Turquesa', quantity: 2, total: 48000, kind: 'physical',
  customer: { name: 'Omitir', email: 'privado@example.invalid', address: 'privado' },
  claim_hash: 'privado', checkout_url: 'privado',
};

function flow({ sale = sample, demo = false, reject = false, loseAck = false } = {}) {
  const log = { state: 'queued', messages: [] };
  const edge = createNoticeHandler({
    async claim(hash) {
      assert.match(hash, /^[a-f0-9]{64}$/);
      assert.notEqual(hash, ticket);
      if (log.state !== 'queued') return null;
      log.state = 'sending';
      return { order_id: demo ? null : sample.id, test: demo };
    },
    async paid(id) {
      assert.equal(id, sample.id);
      return sale;
    },
    async finish(hash, state) {
      if (loseAck) throw new Error('no ack');
      assert.equal(log.state, 'sending');
      log.state = state;
    },
  });
  const send = async m => {
    log.messages.push(m);
    if (reject) throw Object.assign(new Error('rejected'), { responseCode: 550 });
  };
  const handle = saleNoticeHandler(send, async (key, action) => {
    const response = await edge(make({ ticket: key, action }));
    if (response.status === 403) return null;
    if (!response.ok) throw new Error('edge');
    const body = await response.json();
    assert.doesNotMatch(JSON.stringify(body), /privado|Omitir|checkout_url|claim_hash/);
    return body;
  });
  return { log, handle, edge };
}

test('Una sola entrega ante dos avisos simultáneos, con resumen y sin los datos del comprador', async () => {
  const { log, handle } = flow();
  const replies = await Promise.all([handle(make({ ticket })), handle(make({ ticket }))]);
  assert.deepEqual(replies.map(r => r.status).sort(), [204, 403]);
  assert.equal(log.state, 'sent');
  assert.equal(log.messages.length, 1);
  const mail = log.messages[0];
  assert.ok(mail.text.endsWith('https://capaco3d.com/admin/#pedidos'));
  assert.match(mail.text, /NEMA 17.*Turquesa.*Cantidad · 2.*\$48\.000 COP.*capaco3d\.com\/admin\//s);
  assert.doesNotMatch(JSON.stringify(mail), /privado|Omitir/);
  assert.equal(mail.messageId, '<venta-' + sample.id + '@capaco3d.com>');
});

test('Una descarga aprobada se identifica como digital y no ordena despacharla', async () => {
  const { log, handle } = flow({ sale: { ...sample, kind: 'digital', quantity: 1, total: 8000, finish: 'Solo archivo 3D · STL + 3MF' } });
  assert.equal((await handle(make({ ticket }))).status, 204);
  assert.match(log.messages[0].text, /STL \+ 3MF.*\$8\.000 COP.*No requiere envío/s);
  assert.doesNotMatch(log.messages[0].text, /despachar/);
});

test('No hay correo si la orden ya no está pagada o el cliente aporta campos no permitidos', async () => {
  const { log, handle, edge } = flow({ sale: null });
  assert.equal((await handle(make({}, 'GET'))).status, 405);
  for (const input of [{ ticket: 'x' }, { test: true }, { ticket, to: 'test@example.invalid' }, { ticket, sale: sample }])
    assert.equal((await handle(make(input))).status, 400);
  assert.equal((await edge(make({ action: 'claim' }))).status, 403);
  assert.equal((await edge(make({ ticket, action: 'reset' }))).status, 403);
  assert.equal(log.state, 'queued');
  assert.equal((await handle(make({ ticket }))).status, 403);
  assert.equal(log.state, 'skipped');
  assert.equal(log.messages.length, 0);
  assert.throws(() => saleMail({ sale: { ...sample, total: 0 } }));
});

test('La prueba es explícita, única y aislada de los pedidos', async () => {
  const { log, handle } = flow({ demo: true });
  assert.equal((await handle(make({ ticket }))).status, 204);
  assert.equal((await handle(make({ ticket }))).status, 403);
  assert.equal(log.messages.length, 1);
  assert.match(log.messages[0].subject, /PRUEBA/);
  assert.ok(log.messages[0].text.endsWith('https://capaco3d.com/admin/#pedidos'));
  assert.match(log.messages[0].text, /No se creó ningún pedido/);
  assert.doesNotMatch(log.messages[0].text, /NEMA|\$|Referencia ·/);
});

test('Un rechazo SMTP o un acuse perdido nunca reenvían el correo', async () => {
  for (const config of [{ reject: true }, { loseAck: true }]) {
    const { log, handle } = flow(config);
    assert.equal((await handle(make({ ticket }))).status, config.reject ? 502 : 503);
    assert.equal((await handle(make({ ticket }))).status, 403);
    assert.equal(log.state, config.reject ? 'failed' : 'sending');
    assert.equal(log.messages.length, 1);
  }
});

test('Un solo aviso separa los artículos a imprimir de los archivos, sin rutas ni datos privados', async () => {
  const items = [
    { title: 'Panda', fixed: false, white: false, quantity: 2, unitPrice: 5000 },
    { title: 'Pieza', label: 'Un color · Azul', variant: 'single', quantity: 1, unitPrice: 20000 },
    { title: 'Motor', label: 'Solo archivo 3D · STL', variant: 'digital', quantity: 1, unitPrice: 8000, path: 'privado' },
  ];
  const sale = { ...sample, items, quantity: 1, download_paths: ['privado'] };
  const { log, handle } = flow({ sale });
  assert.equal((await handle(make({ ticket }))).status, 204);
  const [mail] = log.messages;
  assert.match(mail.subject, /3 piezas impresas · 1 archivo 3D · \$48\.000 COP/);
  assert.match(mail.text, /2 × Panda · Articulado · A color · \$10\.000/);
  assert.match(mail.text, /1 × Pieza · Un color · Azul/);
  assert.match(mail.text, /1 × Motor · Solo archivo 3D · STL/);
  assert.match(mail.text, /Envío · \$10\.000 COP/);
  assert.doesNotMatch(JSON.stringify(mail), /privado|Omitir|download_paths|claim_hash/);
});
