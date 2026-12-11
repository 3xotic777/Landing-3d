update public.catalog_pieces
set model = replace(model, 'despiece/', 'giro/')
where model in (
  'despiece/yoshi-en-huevo',
  'despiece/kuromi',
  'despiece/pinguino-con-gorro',
  'despiece/gato-sujetacortinas',
  'despiece/joyero-sardinas'
);
