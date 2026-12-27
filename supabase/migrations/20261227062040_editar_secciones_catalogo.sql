-- Null uses the studio's original artwork and copy, including live piece counts.
-- The internal name still determines the URL, pricing rules and checkout.
alter table public.catalog_sections
  add column card_title text check (length(card_title) <= 48),
  add column card_caption text check (length(card_caption) <= 100),
  add column cover_alt text check (length(cover_alt) <= 160),
  add column cover_path text check (
    cover_path ~ '^uploads/[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}[.](jpg|png|webp|avif)$'
  ),
  add column cover_piece_id uuid,
  add column page_heading text check (length(page_heading) <= 120),
  add column page_intro text check (length(page_intro) <= 800),
  add column seo_title text check (length(seo_title) <= 100),
  add column seo_description text check (length(seo_description) <= 240),
  add constraint one_section_cover check (cover_piece_id is null or cover_path is null);

-- A second FK between these tables would make the PostgREST embed
-- catalog_pieces -> catalog_sections(name) used by checkout ambiguous.
create function public.check_section_cover() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.cover_piece_id is not null then
    perform 1 from public.catalog_pieces
      where id = new.cover_piece_id and section_id = new.id for share;
    if not found then
      raise exception 'La pieza ya no pertenece a esta sección.' using errcode = '40001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.check_section_cover() from public, anon, authenticated;
create trigger check_section_cover before insert or update of cover_piece_id
  on public.catalog_sections for each row execute function public.check_section_cover();

create function public.detach_section_cover() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' or old.section_id is distinct from new.section_id then
    update public.catalog_sections set cover_piece_id = null, cover_alt = null
      where id = old.section_id and cover_piece_id = old.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.detach_section_cover() from public, anon, authenticated;
create trigger detach_section_cover after delete or update of section_id
  on public.catalog_pieces for each row execute function public.detach_section_cover();

-- Save a permutation as one transaction. No partial swaps or stale writes.
create function public.reorder_catalog_sections(ordered_ids uuid[], expected_revisions integer[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  total integer;
begin
  if not exists (select 1 from public.catalog_editors where user_id = (select auth.uid())) then
    raise exception 'Se requiere acceso de edición.' using errcode = '42501';
  end if;
  lock table public.catalog_sections in share row exclusive mode;
  select count(*) into total from public.catalog_sections;
  if cardinality(ordered_ids) is distinct from total
    or cardinality(expected_revisions) is distinct from total
    or total <> (
      select count(distinct s.id)
      from unnest(ordered_ids, expected_revisions) as input(id, revision)
      join public.catalog_sections as s using (id, revision)
    )
  then
    raise exception 'Las secciones cambiaron. Vuelve a cargar la lista.' using errcode = '40001';
  end if;

  update public.catalog_sections as s set position = input.pos
    from unnest(ordered_ids) with ordinality as input(id, pos)
    where s.id = input.id and s.position <> input.pos;
end;
$$;
revoke execute on function public.reorder_catalog_sections(uuid[], integer[]) from public, anon;
grant execute on function public.reorder_catalog_sections(uuid[], integer[]) to authenticated;
