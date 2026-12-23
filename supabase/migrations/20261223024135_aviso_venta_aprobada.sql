-- Record a single owner notice on the first verified payment, independently of the buyer's browser.
-- Only an opaque, one-use ticket is sent over HTTPS. No customer fields leave shop_orders.
create extension if not exists pg_net with schema extensions;
create schema if not exists shop_private;
revoke all on schema shop_private from public, anon, authenticated;
grant usage on schema shop_private to service_role;

create table public.shop_sale_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique references public.shop_orders(id),
  test boolean not null default false check (test = (order_id is null)),
  state text not null default 'queued' check (state in ('queued','sending','sent','failed','skipped','uncertain')),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  ticket_hash text unique,
  valid_until timestamptz,
  request_id bigint,
  constraint receipt_time check ((state = 'sent') = (sent_at is not null))
);
-- A single isolated delivery check. It never creates a purchase or changes a payment.
create unique index shop_one_mail_test on public.shop_sale_notifications(test) where test;

alter table public.shop_sale_notifications enable row level security;
revoke all on public.shop_sale_notifications from public, anon, authenticated, service_role;
grant select, insert, update on public.shop_sale_notifications to service_role;

create function shop_private.dispatch_sale_notice()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  ticket text := encode(extensions.gen_random_bytes(32), 'hex');
  request bigint;
begin
  -- pg_net issues requests only after commit. A duplicate INSERT does not dispatch.
  request := net.http_post(
    url := 'https://capaco3d.com/api/aviso-venta',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('ticket', ticket),
    timeout_milliseconds := 55000
  );
  update public.shop_sale_notifications
    set request_id = request, ticket_hash = encode(sha256(convert_to(ticket, 'UTF8')), 'hex'),
        valid_until = now() + interval '10 minutes', claimed_at = null
    where id = new.id;
  return new;
exception when others then
  update public.shop_sale_notifications set state = 'failed', ticket_hash = null where id = new.id;
  raise warning 'Sale notification enqueue failed (%)', sqlstate;
  return new;
end;
$$;
revoke all on function shop_private.dispatch_sale_notice() from public, anon, authenticated;
grant execute on function shop_private.dispatch_sale_notice() to service_role;

create trigger send_sale_notification after insert on public.shop_sale_notifications
  for each row execute function shop_private.dispatch_sale_notice();

create function shop_private.queue_paid_order()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status = 'paid' then return new; end if;
  insert into public.shop_sale_notifications (order_id) values (new.id)
    on conflict (order_id) do nothing;
  return new;
exception when others then
  -- Never block the verified status, delivery, or a signed download on a mail issue.
  raise warning 'Sale notification recording failed (%)', sqlstate;
  return new;
end;
$$;
revoke all on function shop_private.queue_paid_order() from public, anon, authenticated;
grant execute on function shop_private.queue_paid_order() to service_role;

create trigger notify_verified_sale after insert or update of status on public.shop_orders
  for each row when (new.status = 'paid') execute function shop_private.queue_paid_order();
