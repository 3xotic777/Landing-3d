-- Nácar de 44,2 cm. Los dos acabados físicos comparten precios en la tienda y en el pago.
insert into public.catalog_pieces
  (id, section_id, title, description, images, model, credit, position)
values (
  '03b621d4-4faa-4d2a-890e-f88430dfd40d',
  '304fa027-47ef-4792-9a9b-000000000007',
  'Nácar · Reina biomecánica',
  'Nácar abre las manos bajo una corona en abanico entre dos quimeras. Al girarla verás la columna que baja por su espalda hasta el pedestal. Mide 44,2 cm y se entrega armada en una pose fija. Puedes elegirla pintada a mano en marfil y grafito o en blanco para pintarla tú. Las imágenes muestran el modelo digital. En la pieza impresa pueden notarse líneas finas y juntas.',
  array[
    '/media/nacar-reina-biomecanica-blanco.webp',
    '/media/nacar-reina-biomecanica-frente.webp',
    '/media/nacar-reina-biomecanica-retrato.webp',
    '/media/nacar-reina-biomecanica-arcos.webp',
    '/media/nacar-reina-biomecanica-quimera.webp',
    '/media/nacar-reina-biomecanica-mano.webp',
    '/media/nacar-reina-biomecanica-espalda.webp',
    '/media/nacar-reina-biomecanica-costillas.webp',
    '/media/nacar-reina-biomecanica-base.webp',
    '/media/nacar-reina-biomecanica-perfil.webp',
    '/media/nacar-reina-biomecanica-estudio.webp'
  ]::text[],
  'giro/nacar-reina-biomecanica',
  'Capa a Capa 3D · Inspirada en el video de @ninetysixfreaks',
  -4
) on conflict (id) do nothing;
