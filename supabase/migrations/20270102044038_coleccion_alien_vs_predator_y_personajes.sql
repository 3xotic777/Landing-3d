-- Tres fichas físicas. Solo los personajes tienen una descarga individual.
-- Se conservan los textos que la tienda haya personalizado desde el panel.
update public.catalog_sections
set card_caption = 'Alien vs. Predator, Hogwarts y Pequeños guerreros'
where id = '6aaecf37-e29d-4f84-a1ad-593b5e96cbca' and card_caption = 'Hogwarts y Pequeños guerreros';

update public.catalog_sections
set seo_description = 'Descubre las colecciones de Alien vs. Predator, Harry Potter y Pequeños guerreros. Cada conjunto se vende en blanco o pintado a mano. Envíos en Colombia.'
where id = '6aaecf37-e29d-4f84-a1ad-593b5e96cbca'
  and seo_description = 'Conoce Hogwarts con 10 piezas y Pequeños guerreros con 13 figuras. Colecciones completas en blanco o pintadas a mano. Envíos en Colombia.';

insert into public.catalog_pieces (id, section_id, title, description, images, model, credit, position)
values
  ('6db78cf4-9e0e-4bab-a6a1-267d40c714ff',
   '6aaecf37-e29d-4f84-a1ad-593b5e96cbca',
   'Alien vs. Predator',
   'El Xenomorfo despliega la cola frente a Predator. Puedes cambiar la cabeza del cazador para mostrar el casco o las mandíbulas abiertas. Completan la colección el Facehugger de cola enroscada y un llavero del casco con argolla metálica.',
   array['/media/coleccion-alien-vs-predator.webp', '/media/coleccion-alien-vs-predator-duelo.webp', '/media/coleccion-alien-vs-predator-cabezas.webp', '/media/coleccion-alien-vs-predator-facehugger.webp', '/media/coleccion-alien-vs-predator-llavero.webp'],
   null,
   'Capa a Capa 3D',
   0),
  ('7ea5d161-60a5-4ef9-afd4-a28631f76dd1',
   '304fa027-47ef-4792-9a9b-000000000007',
   'Xenomorfo',
   'El Xenomorfo inclina la cabeza y abre las fauces sobre una rejilla industrial. La cola se eleva en un arco de vértebras hasta la punta afilada. La figura mide 24 cm con la base integrada y se imprime en una sola pieza.',
   array['/media/xenomorfo-blanco.webp', '/media/xenomorfo-frente.webp', '/media/xenomorfo-perfil.webp', '/media/xenomorfo-fauces.webp', '/media/xenomorfo-dientes.webp', '/media/xenomorfo-espalda.webp', '/media/xenomorfo-cola.webp', '/media/xenomorfo-base.webp', '/media/xenomorfo-estudio.webp'],
   'giro/xenomorfo',
   'Capa a Capa 3D',
   -6),
  ('0ed1aabd-e10a-4efc-ad91-289b51de05af',
   '304fa027-47ef-4792-9a9b-000000000007',
   'Predator',
   'Predator lleva el cañón al hombro y las hojas de la muñeca extendidas. Cambia la cabeza con casco por la de mandíbulas abiertas sin usar pegamento. Ambas vienen incluidas. El cuerpo y la base selvática forman una pieza. Mide unos 24 cm montado.',
   array['/media/predator-blanco.webp', '/media/predator-frente.webp', '/media/predator-casco.webp', '/media/predator-rostro.webp', '/media/predator-descubierto.webp', '/media/predator-cabezas.webp', '/media/predator-filos.webp', '/media/predator-canon.webp', '/media/predator-espalda.webp', '/media/predator-estudio.webp'],
   'giro/predator',
   'Capa a Capa 3D',
   -5)
on conflict (id) do nothing;
