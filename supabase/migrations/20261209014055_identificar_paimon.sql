update public.catalog_pieces
set title = 'Paimon · Genshin Impact',
    description = 'Paimon, la compañera de viaje de Genshin Impact, flota sobre una peana estrellada. Lleva el halo suspendido sobre el cabello y abre los brazos frente a su capa.'
where model = 'coleccion/figura-anime'
  and title = 'Guardiana de las estrellas';
