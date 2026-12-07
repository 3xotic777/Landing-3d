alter table public.catalog_pieces drop constraint catalog_pieces_model_check;
alter table public.catalog_pieces add constraint catalog_pieces_model_check check (
  model in ('marea','pino','cuenco','dragon-cristal','dragon-obsidiana','dragon-antiguo','esfinge','calavera')
  or model ~ '^modelos/[a-f0-9-]{36}[.]glb$'
  or model ~ '^coleccion/[a-z0-9]+(-[a-z0-9]+)*$'
);

with piezas(seccion, slug, titulo, descripcion, credito, fuente, posicion) as (
  values
    ('Navidad', 'esfera-navidena', 'Esfera con escena de Navidad', 'Una ventana en la esfera revela un árbol y pequeñas figuras. Los copos recorren el exterior y una anilla remata la parte superior.', 'Tripo Studio', null, 4),
    ('Navidad', 'feliz-navidad', 'Placa Feliz Navidad', 'Placa con letras en relieve, copos de nieve y dos anillas para colgarla.', 'Tripo Studio', null, 16),
    ('Navidad', 'letrero-navideno', 'Feliz Navidad con gorro', 'Letras de sobremesa en dos niveles. Un gorro de Papá Noel cae sobre una esquina del letrero.', 'Tripo Studio', null, 18),
    ('Personajes', 'figura-anime', 'Guardiana de las estrellas', 'Figura de estilo anime con una corona suspendida y una capa abierta, sobre una base circular con una estrella.', 'Tripo Studio', null, 14),
    ('Halloween', 'bruja-del-sombrero', 'Bruja del gran sombrero', 'Una bruja con bastón y un sombrero de ala ancha, sobre un pedestal circular.', 'chani29 · Tripo Studio', 'https://studio.tripo3d.ai/es/3d-model/eve-witch-of-destruction-a-female-character-wearing-a-large-black-p-599c580a-14d5-4ee2-ad6c-3f335069b671', 17),
    ('Dragones', 'dragon-de-las-mareas', 'Dragón de las mareas', 'Una cresta de aletas rodea la cabeza de este dragón marino. Su cuerpo escamoso se alza sobre una base de roca.', 'crazydav · Tripo Studio', 'https://studio.tripo3d.ai/es/3d-model/a-bipedal-reptilian-dragon-with-green-scaled-skin-and-a-tan-underbelly-912c772c-d780-4257-85d7-2e3acd615681', 6),
    ('Navidad', 'galleta-y-perrito', 'Galleta de jengibre y su perrito', 'Un personaje de jengibre lleva gorro, bufanda y bastón de caramelo junto a su compañero de cuatro patas.', 'Tabita · Tripo Studio', 'https://studio.tripo3d.ai/es/3d-model/gingerbread-man-wearing-santa-hat-and-scarf-with-candy-cane-and-a-dog-8e8087cd-f47a-488d-958b-0907f80bbc6d', 10),
    ('Navidad', 'dragon-de-navidad', 'Dragón de Navidad', 'Un dragón con gorro de Papá Noel descansa sobre un regalo. La cinta, las alas y las patitas se pueden ver al girarlo.', '20ndone9 · Tripo Studio', 'https://studio.tripo3d.ai/es/3d-model/a-small-green-dragon-wearing-a-red-and-white-santa-hat-sitting-atop-a-02898c5c-5a14-40ec-937f-04aaec1f58fc', 5),
    ('Dragones', 'dragon-del-cascaron', 'Dragón del cascarón', 'Una cría asoma entre los bordes de un huevo agrietado, con las alas abiertas y las patas delanteras sobre el cascarón.', 'Cola · Tripo Studio', 'https://studio.tripo3d.ai/es/3d-model/a-small-wide-eyed-baby-dragon-with-teal-scaled-skin-and-large-spread-747ad56d-a706-4cf2-9398-fec7689cfb83', 9)
)
insert into public.catalog_pieces(section_id, title, description, images, model, credit, source_url, position)
select s.id, p.titulo, p.descripcion, array['/media/' || p.slug || '.webp'],
       'coleccion/' || p.slug, p.credito, p.fuente, p.posicion
from piezas p
join public.catalog_sections s on s.name = p.seccion
where not exists (
  select 1 from public.catalog_pieces c where c.model = 'coleccion/' || p.slug
);
