-- Actualiza solo las dos descripciones verificadas de Personajes. Se mantienen enlaces, orden y precios.
do $uniformes$
begin
  update public.catalog_pieces as p
     set description = 'Harry levanta la varita mientras Hedwig descansa en su guante de cuero. La bufanda de Gryffindor se cruza sobre la túnica y ondea a un lado. Entre los mechones del flequillo asoma la cicatriz en forma de rayo.'
   where p.id = '5540f6c1-0167-4788-a3c8-848e275c342e'
     and p.model = 'giro/harry-potter-hedwig'
     and p.section_id = (select id from public.catalog_sections where name = 'Personajes')
     and p.title = 'Harry Potter y Hedwig'
     and p.revision = 2
     and p.description = 'Harry sostiene la varita mientras Hedwig descansa en su guante de cuero. Tras las gafas redondas se ven sus ojos verdes y bajo el flequillo asoma la cicatriz en forma de rayo.';
  if not found then raise exception 'La ficha de Harry Potter y Hedwig cambió. Revisar antes de publicar.'; end if;

  update public.catalog_pieces as p
     set description = 'Hermione lleva dos libros y alza la varita. Los rizos caen sobre la bufanda de Gryffindor, que se pliega sobre la túnica. Una estrella dorada adorna el libro de hechizos y Crookshanks descansa a sus pies con un cascabel.'
   where p.id = '859d2e1b-ce34-4644-a72f-70f71a8289f2'
     and p.model = 'giro/hermione-crookshanks'
     and p.section_id = (select id from public.catalog_sections where name = 'Personajes')
     and p.title = 'Hermione Granger y Crookshanks'
     and p.revision = 2
     and p.description = 'Hermione alza la varita y sostiene dos libros con la mano izquierda. Una estrella dorada adorna la portada del libro de hechizos. Crookshanks está sentado a sus pies.';
  if not found then raise exception 'La ficha de Hermione Granger y Crookshanks cambió. Revisar antes de publicar.'; end if;
end;
$uniformes$;
