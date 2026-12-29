-- Áurea de 42,5 cm. Las dos variantes físicas se tarifan en el catálogo y en el pago.
insert into public.catalog_pieces
  (id, section_id, title, description, images, model, credit, position)
values (
  'ff2220fa-330f-4568-9580-68d83eccba11',
  '304fa027-47ef-4792-9a9b-000000000007',
  'Áurea · Ángel biomecánico',
  'Áurea cierra los ojos y apoya la mano en la frente. De su corona de filamentos nace una aureola color ámbar. Los cables se entrelazan con los pliegues del vestido hasta alcanzar la base circular. La figura mide 42,5 cm de alto y se entrega armada, pintada a mano o en blanco para que la pintes tú. La aureola es decorativa y no incluye luz.',
  array[
    '/media/aurea-angel-biomecanico-blanco.webp',
    '/media/aurea-angel-biomecanico-frente.webp',
    '/media/aurea-angel-biomecanico-retrato.webp',
    '/media/aurea-angel-biomecanico-corona.webp',
    '/media/aurea-angel-biomecanico-pliegues.webp',
    '/media/aurea-angel-biomecanico-espalda.webp',
    '/media/aurea-angel-biomecanico-manto.webp',
    '/media/aurea-angel-biomecanico-perfil.webp',
    '/media/aurea-angel-biomecanico-estudio.webp'
  ]::text[],
  'giro/aurea-angel-biomecanico',
  'Capa a Capa 3D · Inspirada en el video de @ninetysixfreaks',
  -3
) on conflict (id) do nothing;
