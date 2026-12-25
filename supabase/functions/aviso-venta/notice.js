const reply = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' },
});
const denied = () => reply({ ok: false }, 403);

export function createNoticeHandler(store) {
  return async request => {
    if (request.method !== 'POST') return reply({ ok: false }, 405);
    if (!request.headers.get('content-type')?.startsWith('application/json') ||
      Number(request.headers.get('content-length')) > 512) return denied();
    const input = await request.json().catch(() => null);
    if (typeof input?.ticket !== 'string' || !/^[a-f0-9]{64}$/.test(input.ticket)) return denied();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.ticket));
    const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
    try {
      if (['sent', 'failed', 'uncertain'].includes(input.action)) {
        await store.finish(hash, input.action);
        return reply({ ok: true });
      }
      if (input.action !== 'claim') return denied();
      const notice = await store.claim(hash, new Date().toISOString());
      if (!notice) return denied();
      if (notice.test && !notice.order_id) return reply({ test: true });
      const paid = await store.paid(notice.order_id);
      if (!paid) {
        await store.finish(hash, 'skipped');
        return denied();
      }
      const { id, title, finish, quantity, total, kind } = paid;
      const sale = { id, title, finish, quantity, total, kind };
      if (Array.isArray(paid.items) && paid.items.length) {
        // Keep buyer data, file paths and payment credentials out of email.
        sale.items = paid.items.map(item => ({
          title: item.title, quantity: item.quantity, unitPrice: item.unitPrice,
          label: item.label || ((item.fixed ? 'Fijo' : 'Articulado') + (item.white ? ' · Blanco' : ' · A color')),
          digital: item.variant === 'digital',
        }));
        sale.quantity = sale.items.reduce((sum, item) => sum + item.quantity, 0);
      }
      return reply({ sale });
    } catch {
      return reply({ ok: false }, 503);
    }
  };
}
