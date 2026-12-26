-- The Modo Siesta palette lives in siesta.js, separately from piece-designs.json.
-- One five-tone miniature. The white version keeps the standard keychain price.
do $owl$
begin
  update public.catalog_pieces p
     set price_design = (1000 * round((5000 + 9 * 25000.0 / 60 + 1250) / 1000))::integer
   where p.id = '8c6b4680-e46d-4f1e-bc23-c78e3b000018'
     and p.title = 'Búho' and p.images[1] = '/media/siesta-18.webp'
     and p.section_id = (select id from public.catalog_sections where name = 'Llaveritos')
     and p.price_design is null and p.price_single is null and p.revision = 1;
  if not found then raise exception 'Revisar el precio del llavero Búho antes de cambiarlo'; end if;
end;
$owl$;
