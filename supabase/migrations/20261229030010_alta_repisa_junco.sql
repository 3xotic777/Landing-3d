-- Junco de 100 cm. Los otros largos se cotizan por separado.
insert into public.catalog_pieces
  (id, section_id, title, description, images, model, credit, position)
values (
  '4d69ab2d-19cd-4410-aa29-8402a0bdfab3',
  '304fa027-47ef-4792-9a9b-000000000001',
  'Repisa Junco',
  'Organiza tu escritorio con tres cajones, una bandeja extraíble, dos plataformas y soportes para audífonos y celular. Los cinco tramos encajan sin tornillos. El precio corresponde a la repisa de 1 metro. Nos acomodamos a la medida de tu escritorio. Para otro largo, escríbenos por WhatsApp antes de comprar y te cotizamos. Para objetos ligeros. Mantén el monitor en su propio soporte.',
  array['/media/repisa-junco.webp', '/media/repisa-junco-perfil.webp', '/media/repisa-junco-reverso.webp', '/media/repisa-junco-detalle.webp']::text[],
  'giro/repisa-junco',
  'Capa a Capa 3D',
  3
) on conflict (id) do nothing;
