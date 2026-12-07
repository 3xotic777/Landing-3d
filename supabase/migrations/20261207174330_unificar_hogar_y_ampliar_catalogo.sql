-- Estas tres secciones proceden de la migración de catálogo inicial.
-- El bloqueo dura lo que tarda la transacción y evita altas en una sección intermedia.
lock table public.catalog_sections, public.catalog_pieces in share row exclusive mode;

update public.catalog_sections
set name = 'Hogar, decoración y plantas'
where id = '304fa027-47ef-4792-9a9b-000000000001'
  and name is distinct from 'Hogar, decoración y plantas';

update public.catalog_pieces
set section_id = '304fa027-47ef-4792-9a9b-000000000001'
where section_id in ('304fa027-47ef-4792-9a9b-000000000002', '304fa027-47ef-4792-9a9b-000000000003');

delete from public.catalog_sections
where id in ('304fa027-47ef-4792-9a9b-000000000002', '304fa027-47ef-4792-9a9b-000000000003');

alter table public.catalog_pieces drop constraint catalog_pieces_model_check;
alter table public.catalog_pieces add constraint catalog_pieces_model_check check (
  model in ('marea','pino','cuenco','dragon-cristal','dragon-obsidiana','dragon-antiguo','esfinge','calavera')
  or model ~ '^modelos/[a-f0-9-]{36}[.]glb$'
  or model ~ '^(coleccion|giro|despiece)/[a-z0-9]+(-[a-z0-9]+)*$'
);

with piezas(seccion, titulo, descripcion, fotos, modelo, autor, orden) as (
  values
    ('Hogar, decoración y plantas', 'Maceta Barista', 'Una pequeña figura sostiene una taza frente al recipiente para la planta.', array['/media/maceta-barista.webp'], 'giro/maceta-barista', 'CozyCraftStudios', 12),
    ('Hogar, decoración y plantas', 'Cuenco Gato', 'Un gato enroscado forma las paredes de este cuenco, con las orejas en el borde.', array['/media/cuenco-gato.webp'], 'giro/cuenco-gato', 'BlackMarketier', 18),
    ('Hogar, decoración y plantas', 'Maceta Niña de las flores', 'La figura apoya el rostro en las manos. Las flores en relieve rodean la abertura de la maceta.', array['/media/maceta-nina-floral.webp'], 'giro/maceta-nina-floral', 'MY LIGHT', 15),
    ('Hogar, decoración y plantas', 'Maceta Lectora', 'Un personaje recostado lee un libro, con un recipiente para la planta en lugar de la cabeza.', array['/media/maceta-lectora.webp', '/media/maceta-lectora-referencia-1.webp'], 'giro/maceta-lectora', 'eatrix', 8),
    ('Hogar, decoración y plantas', 'Portaincienso Viajero espacial', 'Un extraterrestre descansa frente a un platillo volante, a cada extremo de la bandeja.', array['/media/incienso-viajero.webp'], 'giro/incienso-viajero', 'Poneko 3D', 22),
    ('Hogar, decoración y plantas', 'Bandeja Panda para gafas', 'Una bandeja alargada con orejas de panda y espacio para apoyar las gafas.', array['/media/bandeja-panda.webp', '/media/bandeja-panda-referencia-1.webp'], 'giro/bandeja-panda', 'TuTu', 11),
    ('Hogar, decoración y plantas', 'Maceta Plantosaurio', 'Un dinosaurio de cuello largo lleva la maceta en el lomo. Su cola se curva junto a las patas.', array['/media/maceta-plantosaurio.webp', '/media/maceta-plantosaurio-referencia-1.webp'], 'giro/maceta-plantosaurio', 'Sevro', 7),
    ('Hogar, decoración y plantas', 'Gato sujetacortinas', 'Un gato de orejas puntiagudas abraza la tela para recoger la cortina.', array['/media/gato-sujetacortinas.webp', '/media/gato-sujetacortinas-referencia-2.webp'], 'despiece/gato-sujetacortinas', 'Almaxon 3D', 27),
    ('Hogar, decoración y plantas', 'Maceta Gatito', 'Una maceta redondeada con orejas de gato y bigotes marcados en el frente.', array['/media/maceta-gatito.webp'], 'giro/maceta-gatito', 'BotanyChic', 24),
    ('Hogar, decoración y plantas', 'Repisa organizadora', 'Una repisa de pared de perfil bajo, con bordes que ayudan a mantener los objetos en su sitio.', array['/media/repisa-organizadora.webp'], 'giro/repisa-organizadora', 'ccrccrdk', 35),
    ('Dragones', 'Dragón en la luna', 'Un dragón dormido se acurruca en una luna creciente que descansa sobre nubes.', array['/media/dragon-luna.webp', '/media/dragon-luna-referencia-1.webp'], 'giro/dragon-luna', '3DGEPRINTNL', 5),
    ('Dragones', 'Furia Luminosa articulada', 'Un pequeño dragón de grandes ojos con alas plegadas y una larga cola segmentada.', array['/media/furia-luminosa.webp', '/media/furia-luminosa-referencia-1.webp'], 'giro/furia-luminosa', 'Schlingen', 11),
    ('Joyas', 'Árbol joyero con gato', 'Un gato sentado acompaña al árbol cuyas ramas sostienen anillos, cadenas y pulseras.', array['/media/arbol-joyero-gato.webp'], 'giro/arbol-joyero-gato', 'Elisniper', 9),
    ('Joyas', 'Gato de cola alta', 'La cola levantada de este gato sirve de soporte para accesorios. El cuerpo descansa sobre las patas delanteras.', array['/media/gato-cola-alta.webp'], 'giro/gato-cola-alta', 'Sofie', 19),
    ('Joyas', 'Bandeja Gato dormido', 'Una bandeja para joyas con forma de gato tumbado, con sus patas y su cola alrededor del cuenco.', array['/media/bandeja-gato-dormido.webp', '/media/bandeja-gato-dormido-referencia-1.webp'], 'giro/bandeja-gato-dormido', 'Szeregowy Bob', 21),
    ('Joyas', 'Joyero gótico', 'Una bandeja ornamental con arcos apuntados y detalles de tracería.', array['/media/joyero-gotico.webp'], 'giro/joyero-gotico', 'TheHexArtist', 15),
    ('Joyas', 'Árbol para joyas', 'Las ramas desnudas sirven para colgar accesorios y la bandeja redonda recoge las piezas pequeñas.', array['/media/arbol-joyero.webp'], 'giro/arbol-joyero', 'Elisniper', 25),
    ('Joyas', 'Organizador de joyas', 'Un exhibidor rectangular para collares y aretes con una bandeja de compartimentos en la base.', array['/media/organizador-joyas.webp', '/media/organizador-joyas-referencia-2.webp'], 'despiece/organizador-joyas', 'Deltaprints', 28),
    ('Joyas', 'Mano para anillos', 'Una mano de dedos curvos se alza sobre una bandeja circular para organizar anillos y pulseras.', array['/media/mano-anillos.webp'], 'giro/mano-anillos', 'BOBME', 30),
    ('Navidad', 'Reno entre pinos', 'Un reno y un pino rodean un hueco circular para colocar una luz LED decorativa.', array['/media/reno-navideno.webp', '/media/reno-navideno-referencia-1.webp'], 'giro/reno-navideno', 'WoodquarterLabs', 16),
    ('Navidad', 'Pingüino con gorro de Navidad', 'Un pingüino de invierno con gorro de pompón y bufanda.', array['/media/pinguino-con-gorro.webp'], 'despiece/pinguino-con-gorro', 'mika', 10),
    ('Navidad', 'Oso polar de Navidad', 'Un pequeño oso polar de pie, con el hocico redondeado y las cuatro patas apoyadas.', array['/media/oso-polar.webp'], 'giro/oso-polar', 'Keylor', 26),
    ('Personajes', 'Gatito con impermeable', 'Un gatito con impermeable de capucha, bolsillos y botones. La cola asoma por detrás del abrigo.', array['/media/gato-personaje.webp'], 'giro/gato-personaje', '', 6),
    ('Personajes', 'Calavera con audífonos', 'Una calavera con audífonos grandes y dientes marcados.', array['/media/calavera-con-audifonos.webp'], 'giro/calavera-con-audifonos', 'ZForm14', 27),
    ('Personajes', 'Gato mago', 'Un gato encapuchado con bastón y túnica sobre una base circular.', array['/media/gato-mago.webp'], 'giro/gato-mago', 'panozzo', 13),
    ('Personajes', 'Pingüino bebé', 'Un pingüino de cuerpo redondeado con el pico corto y las aletas abiertas.', array['/media/pinguino-bebe.webp'], 'giro/pinguino-bebe', 'The Line Art Girl <3', 25),
    ('Personajes', 'Arquera elfa', 'Una figura de fantasía con arco y orejas puntiagudas.', array['/media/arquera-elfa.webp'], 'giro/arquera-elfa', 'Tripo Studio', 17),
    ('Personajes', 'Frieren en el cofre', 'Frieren en versión chibi, sentada frente a un cofre con su bastón al lado.', array['/media/frieren.webp'], 'giro/frieren', 'Spearman Workshop', 13),
    ('Personajes', 'Goku en Namek', 'Goku en forma de Super Saiyajin sobre una base rodeada por su aura.', array['/media/goku-namek.webp'], 'giro/goku-namek', 'Enrique_Brito', 14),
    ('Personajes', 'Espantapájaros arlequín', 'Una figura de traje remendado, con capucha de dos puntas y cascabeles.', array['/media/espantapajaros-arlequin.webp'], 'giro/espantapajaros-arlequin', 'Tripo Studio', 24),
    ('Personajes', 'Hollow Knight', 'El pequeño caballero de cuernos curvos y capa corta, con los ojos hundidos en su máscara.', array['/media/hollow-knight.webp'], 'giro/hollow-knight', 'Dano98', 19),
    ('Personajes', 'Pikachu travieso', 'Una figura humorística de Pikachu sentado sobre un inodoro en miniatura.', array['/media/pikachu-travieso.webp'], 'giro/pikachu-travieso', 'UROB3D', 26),
    ('Personajes', 'Vecna', 'Vecna en versión de colección, con la cabeza grande y la textura del personaje en relieve.', array['/media/vecna.webp'], 'giro/vecna', 'Betyna99', 21),
    ('Personajes', 'Yoshi en su huevo', 'Yoshi asoma la cabeza desde un huevo moteado, con las mejillas redondeadas y la cresta en el lomo.', array['/media/yoshi-en-huevo.webp', '/media/yoshi-en-huevo-referencia-2.webp'], 'despiece/yoshi-en-huevo', 'mika', 18),
    ('Personajes', 'Kuromi', 'Kuromi con su capucha de puntas largas y el emblema de calavera en la frente.', array['/media/kuromi.webp', '/media/kuromi-referencia-2.webp'], 'despiece/kuromi', '热咖啡不加冰', 22)
)
insert into public.catalog_pieces (section_id, title, description, images, model, credit, position)
select s.id, p.titulo, p.descripcion, p.fotos, p.modelo, p.autor, p.orden
from piezas p
join public.catalog_sections s on s.name = p.seccion
where not exists (select 1 from public.catalog_pieces c where c.model = p.modelo);

-- La ficha del joyero ya tiene una fotografía del taller.
update public.catalog_pieces c
set model = 'despiece/joyero-sardinas',
    credit = case when c.credit = '' then 'kelleninprogress' else c.credit end,
    images = c.images || array(
      select foto from unnest(array['/media/joyero-sardinas-referencia-1.webp','/media/joyero-sardinas-referencia-2.webp']) as foto
      where foto <> all(c.images)
    )
where '/media/sardinas.webp' = any(c.images) and c.model is null;
