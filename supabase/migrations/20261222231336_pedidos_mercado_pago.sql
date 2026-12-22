-- El servicio de cobro es el único escritor. El catálogo público no contiene clientes.
create table public.shop_orders (
  id uuid primary key,
  created_at timestamptz not null default now(),
  piece_id uuid not null,
  title text not null check (length(title) between 1 and 110),
  finish text not null check (length(finish) between 1 and 220),
  size text not null,
  unit_price integer not null check (unit_price > 0),
  quantity smallint not null check (quantity between 1 and 99),
  kind text not null check (kind in ('physical', 'digital')),
  zone text not null check (zone in ('bogota', 'national', 'digital')),
  shipping integer not null check (shipping = case when zone = 'national' then 10000 else 0 end),
  total integer not null check (total = quantity * unit_price + shipping),
  customer jsonb not null check (jsonb_typeof(customer) = 'object' and
    customer ?& array['name','email'] and
    (kind = 'digital' or customer ?& array['phone','city','department','address']) and
    (zone <> 'bogota' or (customer->>'city' = 'Bogotá D.C.' and customer->>'department' = 'Bogotá D.C.'))),
  file_path text,
  claim_hash text,
  constraint shop_delivery check (
    (kind = 'digital' and zone = 'digital' and quantity = 1
       and file_path is not null and file_path ~ '^[a-z0-9-]+/[0-9a-f]{20}[.]zip$'
       and claim_hash is not null and claim_hash ~ '^[0-9a-f]{64}$')
    or (kind = 'physical' and zone <> 'digital' and file_path is null and claim_hash is null)
  ),
  mp_order_id text unique not null,
  mp_seller_id text not null,
  mp_updated_at timestamptz not null,
  checkout_url text not null,
  status text not null default 'created' check (status in
    ('created','pending','paid','failed','canceled','refunded','partial','review'))
);

create index shop_orders_recent on public.shop_orders (created_at desc, id);
alter table public.shop_orders enable row level security;
revoke all on table public.shop_orders from public, anon, authenticated, service_role;
grant select, insert on table public.shop_orders to service_role;
grant update(status, mp_updated_at) on table public.shop_orders to service_role;
grant select(id, created_at, piece_id, title, finish, size, unit_price, quantity, kind, zone, shipping,
  total, customer, mp_order_id, mp_updated_at, status) on public.shop_orders to authenticated;
create policy shop_orders_staff_read on public.shop_orders for select to authenticated
  using (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));

-- No public or authenticated object policy. Only the verified order service can sign a download.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('print-files', 'print-files', false, 50331648, array['application/zip']);
