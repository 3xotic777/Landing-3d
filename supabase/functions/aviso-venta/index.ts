import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { createNoticeHandler } from './notice.js';

const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const db = createClient(Deno.env.get('SUPABASE_URL')!, keys.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// A claim is an atomic update. Retrying the same HTTP request cannot release a second email.
const queue = () => db.from('shop_sale_notifications');
Deno.serve(createNoticeHandler({
  async claim(hash: string, now: string) {
    const { data, error } = await queue().update({ state: 'sending', claimed_at: now })
      .eq('ticket_hash', hash).eq('state', 'queued').gt('valid_until', now)
      .select('order_id,test').maybeSingle();
    if (error) throw new Error('claim');
    return data;
  },
  async paid(orderId: string) {
    const { data, error } = await db.from('shop_orders')
      .select('id,title,finish,quantity,total,kind,items').eq('id', orderId).eq('status', 'paid').maybeSingle();
    if (error) throw new Error('order');
    return data;
  },
  async finish(hash: string, state: string) {
    const { error } = await queue().update({
      state, ticket_hash: null, valid_until: null, sent_at: state === 'sent' ? new Date().toISOString() : null,
    }).eq('ticket_hash', hash).eq('state', 'sending').select('id').single();
    if (error) throw new Error('receipt');
  },
}));
