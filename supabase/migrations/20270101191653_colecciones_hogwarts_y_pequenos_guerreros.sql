-- Los dos importes por colección se mantienen en piece-prices.json.
-- La cantidad representa conjuntos completos. No hay descarga asociada.
insert into public.catalog_sections (id, name, position, card_caption, page_heading, page_intro, seo_title, seo_description)
values
  ('6aaecf37-e29d-4f84-a1ad-593b5e96cbca',
   'Colecciones',
   13,
   'Hogwarts y Pequeños guerreros',
   'Colecciones',
   'Cada colección se compra completa. Elige entre blanco para pintar en casa o el acabado a mano del taller.',
   'Colecciones de figuras 3D en Colombia',
   'Conoce Hogwarts con 10 piezas y Pequeños guerreros con 13 figuras. Colecciones completas en blanco o pintadas a mano. Envíos en Colombia.')
on conflict (id) do nothing;

insert into public.catalog_pieces (id, section_id, title, description, images, model, credit, position)
values
  ('adc4dac4-f0ce-4ca4-8144-52bc2dfcc72f',
   '6aaecf37-e29d-4f84-a1ad-593b5e96cbca',
   'Harry Potter · Hogwarts',
   'Harry con Hedwig y Hermione con Crookshanks acompañan al castillo de Hogwarts. Completan la colección el Sombrero Seleccionador, los cuatro escudos de las casas y dos llaveros, uno con el rostro de Harry y otro con su nombre.',
   array['/media/coleccion-hogwarts.webp', '/media/coleccion-hogwarts-figuras.webp', '/media/coleccion-hogwarts-castillo.webp', '/media/coleccion-hogwarts-sombrero.webp', '/media/coleccion-hogwarts-casas.webp', '/media/coleccion-hogwarts-llaveros.webp'],
   null,
   'Capa a Capa 3D',
   1),
  ('ab81fdba-ad3d-4070-9463-896ff6fcad92',
   '6aaecf37-e29d-4f84-a1ad-593b5e96cbca',
   'Pequeños guerreros',
   'Chip Hazard encabeza a los seis soldados del Comando Élite. Archer reúne a los siete gorgonitas. Cada una de las 13 figuras tiene una pose fija y una base con su nombre. La tarima escalonada es solo para la exhibición.',
   array['/media/coleccion-pequenos-guerreros.webp', '/media/coleccion-pequenos-guerreros-comando.webp', '/media/coleccion-pequenos-guerreros-gorgonitas.webp', '/media/coleccion-pequenos-guerreros-exhibicion.webp'],
   null,
   'Capa a Capa 3D',
   2)
on conflict (id) do nothing;
