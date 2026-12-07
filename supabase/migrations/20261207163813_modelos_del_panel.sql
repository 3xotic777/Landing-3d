alter table public.catalog_pieces drop constraint catalog_pieces_model_check;
alter table public.catalog_pieces add constraint catalog_pieces_model_check check(
  model in ('marea','pino','cuenco','dragon-cristal','dragon-obsidiana','dragon-antiguo','esfinge','calavera')
  or model ~ '^modelos/[a-f0-9-]{36}[.]glb$'
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('modelos-catalogo','modelos-catalogo',true,26214400,array['model/gltf-binary']);
create policy model_upload on storage.objects for insert to authenticated
with check(bucket_id='modelos-catalogo' and exists(select 1 from public.catalog_editors));
create policy model_file_list on storage.objects for select to authenticated
using(bucket_id='modelos-catalogo' and exists(select 1 from public.catalog_editors));
create policy model_remove on storage.objects for delete to authenticated
using(bucket_id='modelos-catalogo' and exists(select 1 from public.catalog_editors));
