-- 2B se ofrece únicamente como pieza física con los dos acabados del taller.
insert into public.catalog_pieces (id, section_id, title, description, images, model, credit, position)
values
  ('fa7790ec-3642-4253-865c-c6d8efdd0a48',
   '304fa027-47ef-4792-9a9b-000000000010',
   '2B · NieR: Automata',
   '2B apoya la punta de la espada sobre una base ovalada con su insignia. El vuelo de la falda deja ver las armas y el fragmento de máquina que la acompaña. Mide 15,5 cm con la base. La versión pintada a mano combina cabello blanco, vestido negro y reflejos de bronce.',
   array['/media/2b-nier-automata-blanco.webp', '/media/2b-nier-automata-frente.webp', '/media/2b-nier-automata-rostro.webp', '/media/2b-nier-automata-perfil.webp', '/media/2b-nier-automata-bordado.webp', '/media/2b-nier-automata-espalda.webp', '/media/2b-nier-automata-maquina.webp', '/media/2b-nier-automata-base.webp', '/media/2b-nier-automata-estudio.webp'],
   'giro/2b-nier-automata',
   '',
   -2)
on conflict (id) do nothing;
