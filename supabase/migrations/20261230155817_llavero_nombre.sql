-- Una ficha para todas las combinaciones. El carrito conserva los datos de producción.
insert into public.catalog_pieces
  (id, section_id, title, description, images, model, credit, position, price_single)
values
  ('05394a64-2ba9-4ab5-a016-87e755cbf4a6', '304fa027-47ef-4792-9a9b-000000000013',
   'Llavero con nombre', 'Tu nombre en relieve, en dos colores. Elige la letra y dale un toque final con un corazón, una estrella o un rayo.',
   array['/media/llavero-con-nombre.webp'], null, 'Capa a Capa 3D', 0, 7000)
on conflict (id) do nothing;
