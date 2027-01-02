// The photographs in a set describe its contents. Only the complete set has a product ID.
import { setKey } from './finishes.js';

export const setSection = '6aaecf37-e29d-4f84-a1ad-593b5e96cbca';
const collections = {
  'coleccion-alien-vs-predator': {
    title: 'Alien vs. Predator',
    count: '4 piezas',
    summary: 'El Xenomorfo, Predator con dos cabezas intercambiables, un Facehugger y un llavero del casco.',
    search: 'Alien vs Predator Xenomorfo Xenomorph Depredador Yautja Facehugger abrazacaras casco llavero',
    views: ['Conjunto', 'Duelo', 'Dos cabezas', 'Facehugger', 'Llavero'],
    groups: [[0, 'Figuras y llavero']],
    portraits: true,
    detailTitle: 'Detalle',
    individual: ['7ea5d161-60a5-4ef9-afd4-a28631f76dd1', '0ed1aabd-e10a-4efc-ad91-289b51de05af'],
    pieces: [
      ['Xenomorfo', '16,0 × 12,7 × 24,0 cm', 'Las costillas y los tendones se prolongan hasta la cola segmentada. La rejilla de la base lleva el nombre en relieve.'],
      ['Predator', '11,9 × 13,2 × 24,0–24,2 cm', 'Elige qué cabeza colocar sobre el cuerpo. La de casco mide un poco menos que la de mandíbulas abiertas. Las dos vienen incluidas y encajan sin pegamento.'],
      ['Facehugger', '13,2 × 21,1 × 3,8 cm', 'Ocho patas se abren en abanico alrededor de los sacos laterales. En la versión pintada, los pliegues de la cola combinan tonos hueso y ámbar.'],
      ['Llavero · Casco de Predator', '5,4 × 2,2 × 5,3 cm', 'El casco sobresale del fondo plano y las trenzas enmarcan los laterales. Incluye una argolla metálica. Las medidas corresponden al casco sin la argolla.'],
    ],
  },
  'coleccion-hogwarts': {
    title: 'Hogwarts',
    count: '10 piezas',
    summary: 'Harry y Hermione, el castillo, el Sombrero Seleccionador, los cuatro escudos y dos llaveros.',
    search: 'Hogwarts Harry Potter Hedwig Hermione Granger Crookshanks Gryffindor Slytherin Ravenclaw Hufflepuff casas escuela castillo sombrero seleccionador escudos llaveros',
    views: ['Conjunto', 'Figuras', 'Castillo', 'Sombrero', 'Escudos', 'Llaveros'],
    groups: [[0, 'Figuras y accesorios']],
    pieces: [
      ['Harry Potter y Hedwig', '9,5 × 8,7 × 15,5 cm', 'Hedwig se posa en el guante de Harry. La bufanda cruza la túnica y la varita apunta hacia arriba.'],
      ['Hermione Granger y Crookshanks', '8,8 × 8,8 × 15,6 cm', 'Hermione sostiene sus libros y la varita. Crookshanks la acompaña junto al borde de la base.'],
      ['Llavero · Rostro de Harry', '4,0 × 1,0 × 5,2 cm', 'Las gafas redondas, la cicatriz y la bufanda distinguen este pequeño retrato de Harry.'],
      ['Castillo de Hogwarts', '20,4 × 14,9 × 17,5 cm', 'El viaducto de seis arcos da paso al colegio. Busca el rosetón del Gran Comedor, el reloj y las barcas en el lago.'],
      ['Sombrero Seleccionador', '10,4 × 9,5 × 9,2 cm', 'Las costuras siguen la curva de la punta. En los pliegues del ala se dibujan los ojos y la boca.'],
      ['Escudo de Gryffindor', '6,3 × 1,9 × 7,7 cm', 'El león de melena en relieve sobre un escudo con el nombre de su casa.'],
      ['Escudo de Slytherin', '6,3 × 1,9 × 7,7 cm', 'La serpiente enroscada tiene el vientre segmentado y las escamas en relieve.'],
      ['Escudo de Ravenclaw', '6,3 × 1,9 × 7,7 cm', 'Un águila con las alas abiertas muestra las sucesivas filas de plumas.'],
      ['Escudo de Hufflepuff', '6,3 × 1,9 × 7,7 cm', 'El tejón se distingue por las franjas de la cabeza y el pelo tallado en el lomo.'],
      ['Llavero · Harry Potter', '8,3 × 0,6 × 2,3 cm', 'Las letras de «Harry Potter» sobresalen del fondo. El trazo de la P termina en un rayo.'],
    ],
  },
  'coleccion-pequenos-guerreros': {
    title: 'Pequeños guerreros',
    count: '13 figuras',
    summary: 'Los seis soldados del Comando Élite y los siete gorgonitas, cada uno con su base y su nombre.',
    search: 'Small Soldiers Comando Elite gorgonitas comandos guerreros figuras pelicula soldados gorgonites gorgonias',
    views: ['Conjunto', 'Comando Élite', 'Gorgonitas', 'En exhibición'],
    groups: [[0, 'Comando Élite'], [6, 'Gorgonitas']],
    portraits: true,
    pieces: [
      ['Chip Hazard', '11,3 × 7,7 × 15,9 cm', 'La mano que da la orden, la mandíbula cuadrada y las insignias del chaleco.'],
      ['Brick Bazooka', '10,0 × 7,5 × 16,7 cm', 'La sonrisa de medio lado, la bandolera y el cañón de varios tubos.'],
      ['Butch Meathook', '11,0 × 7,5 × 17,3 cm', 'El casco con estrella, la perilla y la mira sobre el arma cruzada.'],
      ['Kip Killigan', '9,4 × 8,3 × 16,2 cm', 'Dos estrellas metálicas, una cartuchera cruzada y una sonrisa afilada.'],
      ['Link Static', '9,4 × 7,5 × 16,0 cm', 'Visor con lente roja, radio a la espalda y un corazón en el brazo.'],
      ['Nick Nitro', '10,0 × 7,5 × 15,4 cm', 'Cresta negra, sonrisa torcida y el sol tatuado en el antebrazo.'],
      ['Archer', '11,4 × 8,2 × 16,9 cm', 'El líder gorgonita lleva los colmillos a la vista, tres flechas y grebas de escamas.'],
      ['Slamfist', '19,4 × 11,1 × 14,5 cm', 'Los brazos moteados enmarcan la melena azul. Un puño de piedra y un mazo descansan a cada lado.'],
      ['Punch-It', '16,9 × 10,9 × 16,3 cm', 'La gran cornamenta bifurcada, las hombreras con púas y los puños de rinoceronte.'],
      ['Scratch-It', '8,4 × 5,4 × 8,5 cm', 'Se sostiene en los dedos extendidos, con las cejas en punta y dos hileras de dientes.'],
      ['Ocula', '14,7 × 12,1 × 15,7 cm', 'Un solo ojo con iris verde y dorado, sobre un cuello en S y tres patas de dedos abiertos.'],
      ['Insaniac', '17,1 × 11,0 × 13,8 cm', 'La sonrisa torcida, los ojos desiguales y la bola de púas al extremo de la cadena.'],
      ['Freakenstein', '15,9 × 10,4 × 17,0 cm', 'Un ojo de latón, una mano en la rodilla, engranajes, cables y un puño violeta como pie.'],
    ],
  },
};

export const setFor = piece => collections[setKey(piece)];
export const isSetList = (section, pieces) =>
  section?.id === setSection && pieces.length > 0 && pieces.every(setFor);

// Use a matching render of the printable surface. Never recolor a painted portrait.
export function setPhoto(piece, path, blank, small = false) {
  const key = setKey(piece);
  if (!key || !path?.startsWith('/media/' + key)) return path;
  return path.replace(/\.webp$/, (blank ? '-blanco' : '') + (small ? '-mini' : '') + '.webp');
}

export const partPhoto = (piece, index, view) =>
  '/media/' + setKey(piece) + '-' + String(index + 1).padStart(2, '0') + view + '.webp';
