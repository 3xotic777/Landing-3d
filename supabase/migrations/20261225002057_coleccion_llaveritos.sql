insert into public.catalog_sections (id, name, position)
values ('304fa027-47ef-4792-9a9b-000000000013', 'Llaveritos', 13);

-- Physical products only. Prices and promotions remain editable in the shop.
insert into public.catalog_pieces (id, section_id, title, description, images, position)
select item_id::uuid, '304fa027-47ef-4792-9a9b-000000000013', title, description,
  array['/media/siesta-' || lpad(n::text, 2, '0') || '.webp'], n
from (values
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000001', 'Panda', 'Dos manchas de tinta y un cachete rosado bajo cada ojo.', 1),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000002', 'Pingüino', 'Esconde las aletas y pega el piquito al suelo.', 2),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000003', 'Gato atigrado', 'Tres rayas en la frente y la puntica de la cola color crema.', 3),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000004', 'Corgi', 'Las orejas siguen de guardia aunque se le salga la lengua.', 4),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000005', 'Conejo', 'Dos orejitas rosadas y un pompón blanco en la cola.', 5),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000006', 'Koala', 'Su nariz de botón asoma entre dos orejas redondas.', 6),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000007', 'Cerdito', 'Del hocico rosado a la cola en espiral, todo es redondito.', 7),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000008', 'Panda rojo', 'Se tapa la espalda con su propia cola de rayas.', 8),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000009', 'Capibara', 'Se durmió con una mandarina sobre la cabeza.', 9),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000010', 'Rana', 'Párpados de pistacho y patitas listas para el próximo salto.', 10),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000011', 'Ajolote', 'Seis branquias de coral enmarcan su sonrisa.', 11),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000012', 'Tortuga marina', 'Siete placas sobre el lomo y aletas de color menta.', 12),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000013', 'Zorro', 'Las mejillas de nieve hacen juego con la punta de la cola.', 13),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000014', 'Mapache', 'Duerme con el antifaz puesto y la cola sobre el lomo.', 14),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000015', 'Nutria', 'Bigotes de puntitos y una cola en forma de remo.', 15),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000016', 'Perezoso', 'Una sonrisa tranquila y seis garritas de color crema.', 16),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000017', 'Abeja', 'Alas de vainilla sobre una pijama de rayas color miel y trufa.', 17),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000018', 'Búho', 'Una carita de corazón entre dos alas de canela.', 18),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000019', 'Murciélago', 'Guarda las alas moradas, pero se le asoman los colmillos.', 19),
  ('8c6b4680-e46d-4f1e-bc23-c78e3b000020', 'Dragón', 'Dos cuernitos de vainilla y una cresta hasta la cola.', 20)
) as products(item_id, title, description, n);
