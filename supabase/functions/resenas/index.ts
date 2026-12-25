import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { reviewsHandler } from './handler.js';

const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const db = createClient(Deno.env.get('SUPABASE_URL')!,
  secrets.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

// Never inherit caller credentials. Only this narrow, purchase-checked RPC writes reviews.
Deno.serve(reviewsHandler(async (input: Record<string, unknown>) => {
  const { data, error } = await db.rpc('submit_piece_review', input);
  return error ? null : data;
}));
