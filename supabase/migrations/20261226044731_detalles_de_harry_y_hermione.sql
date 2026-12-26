-- Los dos modelos conservan sus identificadores, enlaces y precios.
do $figuras$
begin
  update public.catalog_pieces p
     set description = 'Harry sostiene la varita mientras Hedwig descansa en su guante de cuero. Tras las gafas redondas se ven sus ojos verdes y bajo el flequillo asoma la cicatriz en forma de rayo.'
   where p.section_id = (select id from public.catalog_sections where name = 'Personajes')
     and p.model = 'giro/harry-potter-hedwig'
     and p.title = 'Harry Potter y Hedwig'
     and p.revision = 1
     and p.description = 'Harry sujeta la varita con una mano y lleva a Hedwig sobre un guante de cuero. Sobre las gafas redondas asoma la cicatriz en forma de rayo.';
  if not found then raise exception 'Revisar la ficha de Harry Potter y Hedwig antes de actualizarla'; end if;

  update public.catalog_pieces p
     set description = 'Hermione alza la varita y sostiene dos libros con la mano izquierda. Una estrella dorada adorna la portada del libro de hechizos. Crookshanks está sentado a sus pies.'
   where p.section_id = (select id from public.catalog_sections where name = 'Personajes')
     and p.model = 'giro/hermione-crookshanks'
     and p.title = 'Hermione Granger y Crookshanks'
     and p.revision = 1
     and p.description = 'Hermione lleva un libro bajo el brazo y la varita en alto. Los dedos se curvan sobre la tapa del libro y su gato Crookshanks se asoma entre los pliegues de la túnica.';
  if not found then raise exception 'Revisar la ficha de Hermione Granger y Crookshanks antes de actualizarla'; end if;
end;
$figuras$;
