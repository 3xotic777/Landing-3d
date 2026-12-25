-- A review belongs to one purchased model, even when the cart has multiple finishes.
-- The private order reference is never granted to storefront or panel clients.
create table public.catalog_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders(id),
  piece_id uuid not null references public.catalog_pieces(id) on delete cascade,
  kind text not null check (kind in ('physical','digital','both')),
  author text not null check (char_length(btrim(author)) between 2 and 45),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(btrim(body)) between 5 and 800),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','published','hidden')),
  unique (order_id, piece_id)
);
create index catalog_reviews_piece_recent on public.catalog_reviews (piece_id, status, created_at desc, id);
create index catalog_reviews_queue on public.catalog_reviews (status, created_at desc, id);
alter table public.catalog_reviews enable row level security;
revoke all on public.catalog_reviews from public, anon, authenticated, service_role;
grant select (id, piece_id, kind, author, rating, body, created_at, status)
  on public.catalog_reviews to anon, authenticated;
grant update (status) on public.catalog_reviews to authenticated;
grant insert, select on public.catalog_reviews to service_role;

create policy reviews_published on public.catalog_reviews for select to anon, authenticated
  using (status = 'published');
create policy reviews_staff_read on public.catalog_reviews for select to authenticated
  using (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));
create policy reviews_staff_moderate on public.catalog_reviews for update to authenticated
  using (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())))
  with check (exists (select 1 from public.catalog_editors where user_id = (select auth.uid())));

-- One transaction checks the original order, fixes the type from its lines and
-- records the review. Neither the reference nor the email is a public query.
create function public.submit_piece_review(
  purchase uuid, buyer_email text, target_piece uuid, display_name text, stars integer, comment_text text
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  purchased_kind text;
begin
  select case
    when o.items is null then o.kind
    when details.printed and details.file then 'both'
    when details.file then 'digital'
    else 'physical'
  end
  into purchased_kind
  from public.shop_orders as o
  cross join lateral (
    select bool_or(coalesce(item->>'variant','') <> 'digital') as printed,
           bool_or(item->>'variant' = 'digital') as file
    from jsonb_array_elements(o.items) as item
    where item->>'pieceId' = target_piece::text
  ) as details
  where o.id = purchase and o.status = 'paid'
    and lower(btrim(o.customer->>'email')) = lower(btrim(buyer_email))
    and ((o.items is null and o.piece_id = target_piece) or details.printed or details.file)
  for share of o;
  if not found then return 'unverified'; end if;

  insert into public.catalog_reviews(order_id, piece_id, kind, author, rating, body)
    values (purchase, target_piece, purchased_kind, display_name, stars, comment_text)
    on conflict (order_id, piece_id) do nothing;
  if not found then return 'duplicate'; end if;
  return 'pending';
exception when foreign_key_violation then
  -- A previously purchased piece may have been retired from the catalog.
  return 'unverified';
end;
$$;
revoke all on function public.submit_piece_review(uuid,text,uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.submit_piece_review(uuid,text,uuid,text,integer,text) to service_role;

-- One snapshot for the visible score, recent reviews and structured data.
-- Never select * here, even inside the server-side renderer.
create function public.piece_review_page(target_piece uuid, start_at integer default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with published as (
    select id, kind, author, rating, body, created_at
    from public.catalog_reviews where piece_id = target_piece and status = 'published'
  ), page as (
    select * from published order by created_at desc, id
    offset greatest(start_at, 0) limit 6
  )
  select jsonb_build_object(
    'count', count(*),
    'average', round(avg(rating), 2),
    'entries', coalesce((select jsonb_agg(page order by created_at desc, id) from page), '[]'::jsonb)
  ) from published;
$$;
revoke all on function public.piece_review_page(uuid,integer) from public;
grant execute on function public.piece_review_page(uuid,integer) to anon, authenticated, service_role;
