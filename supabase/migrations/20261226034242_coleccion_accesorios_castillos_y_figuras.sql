-- Publish the catalog after the viewer assets and checkout prices have been deployed.
-- Resolve sections by name. A changed listing, review or promotion aborts the complete operation.
do $catalog$
declare
  old_section uuid;
  accessories uuid;
  affected integer;
  retired uuid[];
begin
  select id into strict old_section from public.catalog_sections where name = 'Halloween' for update;
  if exists(select 1 from public.catalog_sections where name = 'Accesorios') then
    raise exception 'La colección Accesorios ya existe';
  end if;
  perform 1 from public.catalog_pieces
    where section_id = old_section or title in ('Jarrón Marea', 'Jefe Maestro · Halo', 'Cuenco Pliegue', 'Calavera de estudio', 'Bruja del gran sombrero', 'Repisa organizadora', 'Carcasa Brisa tropical', 'Soporte Costa neón', 'Carcasa Pixel Rush', 'Soporte Portal arcade', 'Mario clásico', 'Mario saluda con la gorra')
    for update;
  select array_agg(p.id) into retired
  from public.catalog_pieces p
  join public.catalog_sections s on s.id = p.section_id
  join (values
    ('Hogar, decoración y plantas', 'Jarrón Marea', '/media/marea.webp', 4),
    ('Videojuegos', 'Jefe Maestro · Halo', '/media/jefe-maestro.webp', 1),
    ('Hogar, decoración y plantas', 'Cuenco Pliegue', '/media/cuenco.webp', 2),
    ('Halloween', 'Calavera de estudio', '/media/calavera.webp', 2),
    ('Halloween', 'Bruja del gran sombrero', '/media/bruja-del-sombrero.webp', 1),
    ('Hogar, decoración y plantas', 'Repisa organizadora', '/media/repisa-organizadora.webp', 1)
  ) as expected(section, title, cover, revision)
    on s.name = expected.section and p.title = expected.title
    and p.images[1] = expected.cover and p.revision = expected.revision;
  if coalesce(cardinality(retired), 0) <> 6
     or exists (select 1 from public.catalog_pieces where section_id = old_section and not id = any(retired))
     or exists (select 1 from public.catalog_reviews where piece_id = any(retired))
     or exists (select 1 from public.catalog_promotions where piece_id = any(retired) or section_id = old_section)
  then raise exception 'Revisar cambios, reseñas o promociones de las fichas anteriores';
  end if;

  insert into public.catalog_sections (name, position)
    select 'Accesorios', position from public.catalog_sections where id = old_section
    returning id into accessories;

  update public.catalog_pieces p
     set section_id = accessories, position = placed.ord
    from (values
      ('giro/carcasa-brisa-tropical', 'Carcasa Brisa tropical', 10),
      ('giro/soporte-costa-neon', 'Soporte Costa neón', 11),
      ('giro/carcasa-pixel-rush', 'Carcasa Pixel Rush', 12),
      ('giro/soporte-portal-arcade', 'Soporte Portal arcade', 13)
    ) as placed(model, title, ord)
   where p.section_id = (select id from public.catalog_sections where name = 'Videojuegos')
     and p.model = placed.model and p.title = placed.title;
  get diagnostics affected = row_count;
  if affected <> 4 then raise exception 'Se esperaban cuatro accesorios de control'; end if;

  update public.catalog_pieces p
     set model = 'giro/' || item.key,
         images = array['/media/' || item.key || '.webp', '/media/' || item.key || '-perfil.webp',
                        '/media/' || item.key || '-reverso.webp', '/media/' || item.key || '-detalle.webp']
    from (values
      ('mario-clasico', 'Mario clásico', 1),
      ('mario-aventura', 'Mario saluda con la gorra', 1)
    ) as item(key, title, revision)
   where p.section_id = (select id from public.catalog_sections where name = 'Videojuegos')
     and p.title = item.title and p.revision = item.revision and p.images[1] = '/media/' || item.key || '.webp';
  get diagnostics affected = row_count;
  if affected <> 2 then raise exception 'Revisar las dos fichas de Mario'; end if;

  -- Only the decorated finish. Keep the panel as the source for current prices.
  -- Printed base + minutes of hand painting at COP 25,000/hour + consumables, rounded to COP 1,000.
  update public.catalog_pieces p
     set price_design = (1000 * round((rates.blank + rates.minutes * 25000.0 / 60 + rates.paint) / 1000))::integer
    from (values
      ('link-bosque', null, 62000, 300, 21000),
      ('kratos-guerrero', null, 31000, 330, 23000),
      ('mario-aventura', null, 52000, 135, 11000),
      ('link-accion', null, 32000, 270, 18000),
      ('kratos-mini', null, 57000, 210, 16000),
      ('link-hyrule', null, 57000, 195, 15000),
      ('sonic-clasico', null, 58000, 135, 11000),
      ('angel-del-ocaso', 200000, 100000, 390, 28000),
      ('mario-clasico', null, 63000, 120, 11000),
      ('frieren', 100000, 19000, 180, 13000),
      ('gato-mago', null, 18000, 150, 12000),
      ('goku-namek', 100000, 63000, 240, 17000),
      ('figura-anime', null, 48000, 270, 19000),
      ('arquera-elfa', 75000, 41000, 300, 20000),
      ('vecna', 70000, 25000, 195, 14500),
      ('calavera-con-audifonos', null, 40000, 135, 11500)
    ) as rates(key, previous, blank, minutes, paint)
   where p.model in ('giro/' || rates.key, 'coleccion/' || rates.key)
     and p.price_design is not distinct from rates.previous
     and p.price_single is null;
  get diagnostics affected = row_count;
  if affected <> 16 then raise exception 'Comprobar si cambió una tarifa de pintura en el panel'; end if;

  delete from public.catalog_pieces where id = any(retired);
  delete from public.catalog_sections where id = old_section;

  insert into public.catalog_pieces (section_id, title, description, images, model, credit, position)
  select s.id, item.title, item.description,
         array['/media/' || item.key || '.webp', '/media/' || item.key || '-perfil.webp',
               '/media/' || item.key || '-reverso.webp', '/media/' || item.key || '-detalle.webp'],
         'giro/' || item.key, 'Capa a Capa 3D', item.ord
    from (values
      ('Personajes', 'harry-potter-hedwig', 1, 'Harry Potter y Hedwig',
       'Harry sujeta la varita con una mano y lleva a Hedwig sobre un guante de cuero. Sobre las gafas redondas asoma la cicatriz en forma de rayo.'),
      ('Personajes', 'hermione-crookshanks', 2, 'Hermione Granger y Crookshanks',
       'Hermione lleva un libro bajo el brazo y la varita en alto. Los dedos se curvan sobre la tapa del libro y su gato Crookshanks se asoma entre los pliegues de la túnica.'),
      ('Videojuegos', 'teemo-explorador', -1, 'Teemo · League of Legends',
       'Teemo sonríe con los ojos cerrados. Levanta la cerbatana con un guante de cuero y deja la otra mano abierta junto a dos setas moteadas. Una pluma roja sobresale de su gorro de explorador.'),
      ('Videojuegos', 'veigar-hechicero', 0, 'Veigar · League of Legends',
       'La punta del sombrero se arquea sobre los ojos amarillos de Veigar. En una mano sostiene el báculo con un cristal turquesa y en la otra abre las garras de un guantelete con placas en cada dedo.'),
      ('Accesorios', 'portacelular-bonsai', 1, 'Portacelular Bonsái',
       'Dos raíces sostienen el celular y el tronco gira hasta formar tres copas de color jade. De las ramas cuelgan pequeñas estrellas doradas. Queda un espacio central para el cable. Para celular en vertical. El teléfono se muestra como referencia.'),
      ('Accesorios', 'portacelular-eclipse', 2, 'Portacelular Eclipse',
       'Un gato de ojos cerrados descansa en la curva de una luna dorada. El celular se apoya a su lado, entre dos topes, bajo pequeñas estrellas en relieve. Para celular en vertical. El teléfono se muestra como referencia.'),
      ('Accesorios', 'portacelular-kraken', 3, 'Portacelular Kraken',
       'Un pulpo rosa estira los tentáculos a lo largo de la base. Los extremos se levantan junto al celular y dejan a la vista dos hileras de ventosas diminutas. Para celular en vertical. El teléfono se muestra como referencia.'),
      ('Accesorios', 'portacelular-orbita', 4, 'Portacelular Órbita',
       'Un astronauta levanta el brazo junto al celular. Por encima flota un planeta con anillos, unido al respaldo por una pequeña órbita. La base recuerda la superficie de la Luna. Para celular en vertical. El teléfono se muestra como referencia.'),
      ('Accesorios', 'portacelular-draco', 5, 'Portacelular Draco',
       'Un pequeño dragón rodea el celular con la cola. Sus cuernos y garras doradas contrastan con la barriga turquesa y las escamas de la frente. Para celular en vertical. El teléfono se muestra como referencia.'),
      ('Accesorios', 'soporte-ps5-ronin', 6, 'Soporte Rōnin para control de PS5',
       'Dos cuernos dorados enmarcan el control y los brazos de la armadura reciben las empuñaduras. Al retirarlo aparece un emblema solar entre las placas del casco samurái. El control se muestra como referencia.'),
      ('Accesorios', 'organizador-arcade', 7, 'Organizador Arcade para seis videojuegos',
       'Seis espacios individuales mantienen las cajas de pie y dejan los lomos a la vista. Los costados tienen la silueta de una máquina arcade con un invasor de píxeles en relieve. Para cajas de 14 × 135 × 170 mm. El organizador se entrega vacío.'),
      ('Accesorios', 'separador-fenix', 8, 'Separador de libros Fénix',
       'Una pluma alargada marca la página. El cuello del fénix y las alas abiertas sobresalen por encima del libro, con pequeñas líneas doradas entre las plumas rojas.'),
      ('Accesorios', 'separador-gato', 9, 'Separador de libros Gato lector',
       'Una fila de huellas doradas recorre la cinta verde. El gato sostiene un libro abierto entre las patas y asoma la cabeza por el borde de las páginas.'),
      ('Hogar, decoración y plantas', 'jarron-lirio-de-seda', 1, 'Jarrón Lirio de Seda',
       'Los pliegues nacen en el pie, giran alrededor del cuerpo y se abren en una boca ondulada como los pétalos de un lirio. Un borde color champaña enmarca la base. Para flores secas o artificiales.'),
      ('Hogar, decoración y plantas', 'repisa-fortaleza', 2, 'Repisa Fortaleza Medieval',
       'Las torres cuadradas protegen seis espacios para libros de bolsillo y objetos ligeros. La puerta tiene herrajes en relieve, y las banderas carmesí llevan una flor de lis dorada. Repisa modular de sobremesa. Se fabrica por módulos. Los libros solo ilustran la escala.'),
      ('Hogar, decoración y plantas', 'repisa-shiro', 2, 'Repisa Castillo Shiro',
       'Tres espacios en el primer nivel y uno en la torre central forman la fachada de un castillo japonés. Los paneles de celosía y los aleros curvos enmarcan libros de bolsillo y objetos ligeros. Repisa modular de sobremesa. Se fabrica por módulos. Los libros solo ilustran la escala.'),
      ('Hogar, decoración y plantas', 'repisa-zahara', 3, 'Repisa Palacio Zahara',
       'Seis espacios en tres niveles dibujan la silueta de un palacio escalonado. Cada terraza acaba en una cúpula turquesa con nervaduras doradas. Repisa modular de sobremesa para libros de bolsillo y objetos ligeros. Se fabrica por módulos. Los libros solo ilustran la escala.'),
      ('Blanco y negro', 'castillo-luna', -1, 'Castillo Luna de Medianoche',
       'Una luna creciente con pequeñas estrellas enmarca las torres del castillo. Desde la escalinata se ve un rosetón sobre la puerta y dos bancos de nubes a sus lados.'),
      ('Blanco y negro', 'castillo-invierno', 0, 'Castillo de Invierno',
       'Un camino de escaleras sube por la roca hasta la puerta del castillo. Pinos nevados, ventanas de arco y torres de distintas alturas rodean la muralla.'),
      ('Blanco y negro', 'castillo-niebla', 1, 'Castillo de la Niebla',
       'Cuatro tejados de alero curvo se elevan sobre una puerta con columnas. Los bordes blancos dibujan las esquinas del castillo japonés sobre una base de roca y nubes.')
    ) as item(section, key, ord, title, description)
    join public.catalog_sections s on s.name = item.section
   where not exists (select 1 from public.catalog_pieces where model = 'giro/' || item.key or title = item.title);
  get diagnostics affected = row_count;
  if affected <> 20 or (select count(*) from public.catalog_pieces where section_id = accessories) <> 13 then
    raise exception 'Revisar las veinte altas y los trece accesorios';
  end if;
end;
$catalog$;
