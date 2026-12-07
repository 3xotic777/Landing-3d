alter table public.catalog_pieces add column source_url text
  check (source_url is null or source_url ~ '^https://studio[.]tripo3d[.]ai/');
insert into public.catalog_pieces(section_id,title,description,images,credit,position) values
('304fa027-47ef-4792-9a9b-000000000004','Dragón de cristal','Una cría con alas facetadas y escamas de cristal, sobre una base de roca. La imagen muestra la referencia digital de Tripo en color.',array['/media/dragon-cristal.webp'],'Tripo Studio',2),
('304fa027-47ef-4792-9a9b-000000000004','Dragón de obsidiana','Un pequeño dragón de cuernos dorados, alas abiertas y cola curva. La imagen muestra la referencia digital de Tripo en color.',array['/media/dragon-obsidiana.webp'],'Tripo Studio',5);
