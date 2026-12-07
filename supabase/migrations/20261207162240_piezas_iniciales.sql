insert into public.catalog_sections(id,name,position) values
('304fa027-47ef-4792-9a9b-000000000001','Hogar',1),
('304fa027-47ef-4792-9a9b-000000000002','Decoración',2),
('304fa027-47ef-4792-9a9b-000000000003','Plantas',3),
('304fa027-47ef-4792-9a9b-000000000004','Dragones',4),
('304fa027-47ef-4792-9a9b-000000000005','Fútbol',5),
('304fa027-47ef-4792-9a9b-000000000006','Joyas',6),
('304fa027-47ef-4792-9a9b-000000000007','Personajes',7),
('304fa027-47ef-4792-9a9b-000000000008','Navidad',8),
('304fa027-47ef-4792-9a9b-000000000009','Halloween',9);
insert into public.catalog_pieces(section_id,title,description,images,model,credit,position) values
('304fa027-47ef-4792-9a9b-000000000002','Jarrón Marea','Sus pliegues giran alrededor de una boca estrecha. Así se ve completo el jarrón que imprime la máquina de la portada.',array['/media/marea.webp'],'marea','',1),
('304fa027-47ef-4792-9a9b-000000000004','Dragón alado','Alas abiertas, hocico corto y dos cuernos. Gira la figura para ver la silueta desde cada ángulo.',array['/media/dragon.webp'],'dragon','Quaternius · CC0',2),
('304fa027-47ef-4792-9a9b-000000000006','Joyero Sardinas','La tapa se desliza para descubrir las sardinas. Una cajita para guardar anillos, aretes y pequeños tesoros.',array['/media/sardinas.webp'],null,'',3),
('304fa027-47ef-4792-9a9b-000000000003','Maceta Entre Manos','Un par de manos sostiene la planta. Las fotos muestran la pieza del taller con una suculenta.',array['/media/manos-portada.webp','/media/manos-1.webp','/media/manos-2.webp','/media/manos-3.webp'],null,'',4),
('304fa027-47ef-4792-9a9b-000000000001','Cuenco Pliegue','Una pieza baja y abierta con borde ondulado, pensada para dejar las llaves y otros objetos pequeños.',array['/media/cuenco.webp'],'cuenco','',5),
('304fa027-47ef-4792-9a9b-000000000005','Escudo Juventus','Escudo de sobremesa con estrellas, laureles y una base que se puede personalizar con un nombre.',array['/media/juventus-portada.webp','/media/juventus-1.webp','/media/juventus-2.webp','/media/escudos.webp'],null,'',6),
('304fa027-47ef-4792-9a9b-000000000007','El pequeño mago','Un sombrero torcido y una pequeña barba le dan carácter a esta miniatura. Vista del modelo sin pintar.',array['/media/mago.webp'],'mago','Quaternius · CC0',7),
('304fa027-47ef-4792-9a9b-000000000008','Pino de sobremesa','Cuatro niveles de ramas plegadas forman un pequeño árbol de Navidad para una mesa o una repisa.',array['/media/pino.webp'],'pino','',8),
('304fa027-47ef-4792-9a9b-000000000009','Fantasma travieso','Una figura de Halloween con cuernos y manos extendidas. Puedes explorar su forma en la vista 3D.',array['/media/fantasma.webp'],'fantasma','Quaternius · CC0',9),
('304fa027-47ef-4792-9a9b-000000000003','Árbol de macetas','Un soporte ramificado que reúne varias macetas pequeñas a distintas alturas.',array['/media/arbol-portada.webp','/media/arbol.webp'],null,'',10),
('304fa027-47ef-4792-9a9b-000000000005','Escudo Barcelona','La silueta del escudo sobre un pedestal con nombre. En la galería puedes ver el resultado impreso.',array['/media/barcelona-portada.webp','/media/barcelona-1.webp','/media/barcelona-2.webp','/media/escudos.webp'],null,'',11),
('304fa027-47ef-4792-9a9b-000000000002','Jarrón Corazones','Relieves en forma de corazón recorren las líneas diagonales de este recipiente decorativo.',array['/media/corazones.webp'],null,'',12);
