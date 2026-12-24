-- Un valor nulo conserva la tarifa original. El máximo permite 99 unidades
-- y el envío nacional en la columna integer de shop_orders.total.
alter table public.catalog_pieces
  add column price_single integer check (price_single between 1 and 21691653),
  add column price_design integer check (price_design between 1 and 21691653),
  add column price_digital integer check (price_digital between 1 and 21691653);

-- Sin referencia de pieza ni sección, la oferta se aplica a toda la tienda.
-- Al borrar su destino también se retira la oferta, nunca se amplía su alcance.
create table public.catalog_promotions (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid references public.catalog_pieces(id) on delete cascade,
  section_id uuid references public.catalog_sections(id) on delete cascade,
  variant text not null check (variant in ('all', 'physical', 'single', 'design', 'digital')),
  percent_off smallint check (percent_off between 1 and 99),
  sale_price integer check (sale_price between 1 and 21691653),
  starts_on date not null default (now() at time zone 'America/Bogota')::date,
  ends_on date,
  enabled boolean not null default true,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  constraint promo_target check (num_nonnulls(piece_id, section_id) <= 1),
  constraint promo_discount check (num_nonnulls(percent_off, sale_price) = 1),
  constraint promo_fixed check (sale_price is null or
    (piece_id is not null and variant in ('single', 'design', 'digital'))),
  constraint promo_dates check (isfinite(starts_on) and
    (ends_on is null or (isfinite(ends_on) and ends_on >= starts_on)))
);
create index catalog_promotions_piece on public.catalog_promotions(piece_id);
create index catalog_promotions_section on public.catalog_promotions(section_id);
create trigger promotion_revision before update on public.catalog_promotions
  for each row execute function public.catalog_revision();

alter table public.catalog_promotions enable row level security;
revoke all on public.catalog_promotions from public, anon, authenticated, service_role;
grant select on public.catalog_promotions to anon, authenticated;
grant insert, update, delete on public.catalog_promotions to authenticated;

-- Fechas inclusivas en Colombia. Solo el taller puede leer borradores y ofertas futuras.
create policy live_promotions on public.catalog_promotions for select to anon using (
  enabled and starts_on <= (now() at time zone 'America/Bogota')::date and
  (ends_on is null or ends_on >= (now() at time zone 'America/Bogota')::date)
);
create policy member_promotions on public.catalog_promotions for select to authenticated using (
  exists (select 1 from public.catalog_editors where user_id = (select auth.uid()))
  or (enabled and starts_on <= (now() at time zone 'America/Bogota')::date and
      (ends_on is null or ends_on >= (now() at time zone 'America/Bogota')::date))
);
create policy add_promotions on public.catalog_promotions for insert to authenticated
  with check (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));
create policy edit_promotions on public.catalog_promotions for update to authenticated
  using (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())))
  with check (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));
create policy remove_promotions on public.catalog_promotions for delete to authenticated
  using (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));
