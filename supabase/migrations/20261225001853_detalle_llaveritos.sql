-- The checkout function stores an immutable breakdown for made-to-order sets.
alter table public.shop_orders add column items jsonb
  check (items is null or (kind = 'physical' and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) between 1 and 80));
-- The existing staff-only RLS policy also applies to this column.
grant select (items) on public.shop_orders to authenticated;
