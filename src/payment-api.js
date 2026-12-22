import { publishableKey, supabaseUrl } from './catalog-data.js';

export async function payments(route, body) {
  const headers = { apikey: publishableKey };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(supabaseUrl + '/functions/v1/mercado-pago/' + route, {
    method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body),
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
    signal: AbortSignal.timeout(route === 'config' ? 9000 : 30000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'unavailable');
  return result;
}

let availability;
export function paymentAvailable() {
  availability ??= payments('config').then(data => data.enabled === true).catch(() => false);
  return availability;
}
