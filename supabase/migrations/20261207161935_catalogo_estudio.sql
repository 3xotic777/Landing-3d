create table public.catalog_editors (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.catalog_editors enable row level security;
revoke all on public.catalog_editors from anon, authenticated;
grant select on public.catalog_editors to authenticated;
create policy own_membership on public.catalog_editors for select to authenticated
  using (user_id = (select auth.uid()));

create table public.catalog_sections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 70),
  position integer not null default 100,
  revision integer not null default 1
);
create unique index catalog_section_name on public.catalog_sections(lower(trim(name)));
create table public.catalog_pieces (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.catalog_sections(id) on delete restrict,
  title text not null check (length(trim(title)) between 1 and 110),
  description text not null default '' check (length(description) <= 1600),
  images text[] not null check (cardinality(images) between 1 and 12),
  model text check (model in ('marea','pino','cuenco','dragon','mago','fantasma')),
  credit text not null default '',
  position integer not null default 100,
  revision integer not null default 1,
  created_at timestamptz not null default now()
);
create index catalog_piece_section on public.catalog_pieces(section_id);
create function public.catalog_revision() returns trigger language plpgsql
set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke execute on function public.catalog_revision() from public, anon, authenticated;
create trigger section_revision before update on public.catalog_sections for each row execute function public.catalog_revision();
create trigger piece_revision before update on public.catalog_pieces for each row execute function public.catalog_revision();
alter table public.catalog_sections enable row level security;
alter table public.catalog_pieces enable row level security;
revoke all on public.catalog_sections, public.catalog_pieces from anon, authenticated;
grant select on public.catalog_sections, public.catalog_pieces to anon, authenticated;
grant insert, update, delete on public.catalog_sections, public.catalog_pieces to authenticated;
create policy read_sections on public.catalog_sections for select to anon, authenticated using (true);
create policy read_pieces on public.catalog_pieces for select to anon, authenticated using (true);
create policy edit_sections on public.catalog_sections for all to authenticated
  using (exists (select 1 from public.catalog_editors))
  with check (exists (select 1 from public.catalog_editors));
create policy edit_pieces on public.catalog_pieces for all to authenticated
  using (exists (select 1 from public.catalog_editors))
  with check (exists (select 1 from public.catalog_editors));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalogo','catalogo',true,8388608,array['image/jpeg','image/png','image/webp','image/avif']);
create policy catalog_upload on storage.objects for insert to authenticated
  with check (bucket_id='catalogo' and exists (select 1 from public.catalog_editors));
create policy catalog_file_list on storage.objects for select to authenticated
  using (bucket_id='catalogo' and exists (select 1 from public.catalog_editors));
create policy catalog_remove on storage.objects for delete to authenticated
  using (bucket_id='catalogo' and exists (select 1 from public.catalog_editors));
