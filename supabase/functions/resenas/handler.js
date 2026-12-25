const shop = 'https://capaco3d.com';
const headers = {
  'Access-Control-Allow-Origin': shop,
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const reply = (state, status) => Response.json({ state }, { headers, status });
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const text = value => typeof value === 'string' ? value.trim().normalize('NFC') : '';
const privateText = /@|https?:|www\.|(?:\d[\s()+.-]*){7}|[a-f0-9]{8}-[a-f0-9]{4}-|[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/iu;

export function reviewInput(data) {
  if (!data || data.consent !== true || !Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5)
    return null;
  const purchase = text(data.reference);
  const target = text(data.pieceId);
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  const author = text(data.author).replace(/\s+/gu, ' ');
  const body = text(data.body).replace(/\r\n?/g, '\n');
  if (!uuid.test(purchase) || purchase[14] !== '4' || !/[89ab]/i.test(purchase[19]) ||
      !uuid.test(target) || email.length > 200 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(email) ||
      author.length < 2 || author.length > 45 || !/^\p{L}[\p{L}\p{M} .’'-]+$/u.test(author) ||
      body.length < 5 || body.length > 800 || !/\p{L}/u.test(body)) return null;
  if (privateText.test(body) || privateText.test(author)) return 'private';
  return { purchase, target_piece: target, buyer_email: email, display_name: author,
    stars: data.rating, comment_text: body };
}

async function readReview(request) {
  const max = 6144;
  if (!request.body || Number(request.headers.get('content-length')) > max) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(max);
  let used = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (used + value.length > max) { await reader.cancel(); return null; }
    bytes.set(value, used);
    used += value.length;
  }
  return reviewInput(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used))));
}

export function reviewsHandler(submit) {
  // Best-effort throttling per worker. The database enforces the unique purchase.
  const traffic = new Map();
  function limited(key) {
    const now = Date.now();
    if (traffic.size >= 512) for (const [k, v] of traffic) if (v.until <= now) traffic.delete(k);
    const hit = traffic.get(key);
    if (hit && hit.until > now) return ++hit.count > 15;
    if (traffic.size >= 4096) return true;
    traffic.set(key, { count: 1, until: now + 60000 });
    return false;
  }
  return async request => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply('invalid', 405);
    if (request.headers.get('origin') !== shop) return reply('unverified', 403);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return reply('invalid', 415);
    if (limited(request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown')) return reply('limited', 429);
    const data = await readReview(request).catch(() => null);
    if (!data || data === 'private') return reply(data || 'invalid', 422);
    try {
      const result = await submit(data);
      if (result === 'pending') return reply(result, 201);
      if (result === 'unverified') return reply(result, 403);
      if (result === 'duplicate') return reply(result, 409);
    } catch { /* Never log or echo a reference, email or database error. */ }
    return reply('unavailable', 503);
  };
}
