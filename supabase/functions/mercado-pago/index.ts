import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { WebhookSignatureValidator } from 'npm:mercadopago@3.7.0';
import { orderStore } from './store.js';
import { createHandler } from './handler.js';
import { publishableKey } from '../../../src/catalog-data.js';

const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const dbUrl = Deno.env.get('SUPABASE_URL')!;
const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};
const db = createClient(dbUrl, secrets.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
const catalog = createClient(dbUrl, publishableKey, options);
Deno.serve(createHandler({
  store: orderStore(db, catalog),
  token: Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')?.trim(),
  secret: Deno.env.get('MERCADOPAGO_WEBHOOK_SECRET')?.trim(),
  seller: Deno.env.get('MERCADOPAGO_SELLER_ID')?.trim(),
  signature: WebhookSignatureValidator,
}));
