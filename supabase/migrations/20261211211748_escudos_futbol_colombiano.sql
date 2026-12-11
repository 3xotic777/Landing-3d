-- Los dos escudos fotografiados se conservan al final de la colección.
update public.catalog_pieces as p
set position = 10
from public.catalog_sections as s
where p.section_id = s.id and s.name = 'Fútbol'
  and p.position = 6 and p.images[1] = '/media/juventus-portada.webp';

with equipos (clave, titulo, descripcion, orden) as (
  values
    ('escudo-millonarios', 'Escudo Millonarios', 'Los aros entrelazados y la M de Millonarios se destacan sobre la diagonal azul y blanca. El escudo encaja en una base con el nombre del club.', 1),
    ('escudo-atletico-nacional', 'Escudo Atlético Nacional', 'Las iniciales AN cruzan la diagonal del escudo. El torreón y las franjas verdes y blancas se distinguen en relieve.', 2),
    ('escudo-santa-fe', 'Escudo Independiente Santa Fe', 'El nombre de Santa Fe en blanco y el punto rojo en relieve dan forma al escudo cardenal. La base lleva el nombre del club.', 3),
    ('escudo-america-de-cali', 'Escudo América de Cali', 'El diablo escarlata, el balón y el nombre del América se recortan en detalle sobre una placa blanca con borde rojo.', 4),
    ('escudo-junior', 'Escudo Junior de Barranquilla', 'Doce estrellas blancas coronan las franjas rojiblancas de esta versión del escudo del Junior. La base azul lleva el nombre del equipo en relieve.', 5),
    ('escudo-deportivo-cali', 'Escudo Deportivo Cali', 'El nombre del club cruza la diagonal verde y blanca. La placa encaja en una base verde con letras en relieve.', 6),
    ('escudo-independiente-medellin', 'Escudo Independiente Medellín', 'La banda azul con la palabra Medellín cruza el escudo de borde dorado. El monograma del DIM ocupa la parte inferior.', 7),
    ('escudo-deportes-tolima', 'Escudo Deportes Tolima', 'Las iniciales del Tolima se unen en el centro del escudo vinotinto y oro. Una línea blanca sigue el contorno de la placa.', 8),
    ('escudo-once-caldas', 'Escudo Once Caldas', 'Las iniciales del Once Caldas se entrelazan sobre el tricolor de Manizales. La estrella dorada se imprime aparte y se monta en la parte superior.', 9)
)
insert into public.catalog_pieces (section_id, title, description, images, model, credit, position)
select s.id, e.titulo, e.descripcion,
       array['/media/' || e.clave || '.webp', '/media/' || e.clave || '-frente.webp'],
       'giro/' || e.clave, 'Capa a Capa 3D', e.orden
from equipos e
join public.catalog_sections s on s.name = 'Fútbol'
where not exists (
  select 1 from public.catalog_pieces p where p.model = 'giro/' || e.clave
);
