alter table public.catalog_pieces drop constraint catalog_pieces_model_check;
alter table public.catalog_pieces add constraint catalog_pieces_model_check
check(model in ('marea','pino','cuenco','dragon','mago','fantasma','dragon-cristal','dragon-obsidiana','dragon-antiguo','esfinge','calavera'));
update public.catalog_pieces set model='dragon-cristal',position=1,
  images=array['/media/dragon-cristal.webp','/media/dragon-cristal-color.webp'],
  description='Alas facetadas, cuernos de cristal y una base de roca. Gira el modelo sin pintar para ver las escamas y compara el acabado con la referencia en color.' where title='Dragón de cristal' and credit='Tripo Studio';
update public.catalog_pieces set title='Dragón unicornio',model='dragon-obsidiana',position=3,
  images=array['/media/dragon-obsidiana.webp','/media/dragon-obsidiana-color.webp'],
  description='Un cuerno en espiral, alas extendidas y una cola curvada. Explora la escultura sin pintar y abre la segunda imagen para ver la referencia en color.' where title='Dragón de obsidiana' and credit='Tripo Studio';
update public.catalog_pieces set title='Dragón oriental',model='dragon-antiguo',position=10,credit='Three D Scans',images=array['/media/dragon-antiguo.webp'],description='Un dragón de cuerpo serpenteante, escamas en relieve y una larga cresta. Escaneo de la figura Plastic Dragon del archivo Three D Scans.' where model='dragon';
update public.catalog_pieces set title='Esfinge con cabeza de grifo',model='esfinge',credit='Three D Scans',images=array['/media/esfinge.webp'],description='Una figura mitológica alada, sentada sobre un pedestal. El modelo procede de un escaneo de una escultura antigua de mármol.' where model='mago';
update public.catalog_pieces set title='Calavera de estudio',model='calavera',credit='Vladimir Petkovic · CC0',images=array['/media/calavera.webp'],description='Una calavera escultórica para Halloween. Gira el modelo para observar la mandíbula, los dientes y el relieve del cráneo.' where model='fantasma';
update public.catalog_pieces set position=2,description='Los pliegues giran en espiral alrededor de una boca estrecha. Gira el jarrón para ver cómo cambia su perfil con la luz.' where model='marea';
alter table public.catalog_pieces drop constraint catalog_pieces_model_check;
alter table public.catalog_pieces add constraint catalog_pieces_model_check
check(model in ('marea','pino','cuenco','dragon-cristal','dragon-obsidiana','dragon-antiguo','esfinge','calavera'));
