import { setFor } from './sets.js';
import { siestaCount } from './siesta.js';
import { isNameTag } from './name-tag.js';

// Slugs identify existing collections. Editing the display copy never changes their URLs.
const sections = {
  llaveritos: {
    card: 'Llaveritos',
    heading: 'Llaveritos',
    title: 'Llaveritos con nombre y animalitos en 3D',
    intro: 'Diseña un llavero con tu nombre o elige entre los ' + siestaCount + ' animalitos de Modo Siesta. Puedes combinarlos en un solo pedido.',
    description: 'Personaliza tu llavero impreso en 3D con nombre, letra y colores. También hay animalitos fijos y articulados de Modo Siesta. Envíos a toda Colombia.',
  },
  'hogar-decoracion-y-plantas': {
    card: 'Macetas y decoración',
    heading: 'Macetas y decoración impresas en 3D',
    intro: 'Elige la repisa Junco a la medida de tu escritorio o compara los castillos con y sin libros. También encontrarás el jarrón Lirio de Seda y macetas con forma de animales.',
    description: 'Elige entre macetas, jarrones y repisas de castillo impresas en 3D. Compara tamaños y acabados para decorar tu casa. Envío gratis en Bogotá.',
  },
  dragones: {
    card: 'Dragones 3D',
    heading: 'Dragones articulados y figuras de dragón en 3D',
    intro: '¿Buscas un dragón con movimiento? Furia Luminosa tiene la cola articulada. Para tu colección también puedes elegir un dragón de cristal, uno oriental o una cría en su cascarón.',
    description: 'Descubre dragones impresos en 3D, desde Furia Luminosa articulada hasta el Dragón de cristal. Elige el acabado o descarga el diseño para imprimir.',
  },
  futbol: {
    card: 'Escudos de fútbol',
    heading: 'Escudos de fútbol impresos en 3D',
    intro: 'Elige el escudo de tu equipo para el escritorio o para regalar a otro hincha. Gira el modelo para ver el relieve de la placa y el nombre sobre la base.',
    description: 'Compra escudos de fútbol en 3D con base para escritorio. Encuentra a Millonarios, Nacional, Santa Fe, Once Caldas y más equipos. Envíos a toda Colombia.',
  },
  joyas: {
    card: 'Joyeros en 3D',
    heading: 'Joyeros y soportes para anillos en 3D',
    intro: 'Cuelga cadenas en un árbol en miniatura, guarda tus anillos en una lata de sardinas o deja los aretes en una bandeja con forma de gato. Revisa las medidas antes de elegir.',
    description: 'Organiza tus anillos, collares y aretes con joyeros impresos en 3D, árboles para joyas y bandejas. Compra la pieza o descarga el archivo.',
  },
  personajes: {
    card: 'Personajes 3D',
    heading: 'Figuras 3D de anime, videojuegos y fantasía',
    intro: 'Acércate para ver a Hedwig en el guante de Harry Potter o busca a Crookshanks a los pies de Hermione. También encontrarás figuras de Frieren, Goku y Paimon.',
    description: 'Figuras de Harry Potter, Hermione Granger, Goku, Frieren y otros personajes en 3D. Elige un acabado a color o un solo tono para pintar.',
  },
  navidad: {
    card: 'Navidad en 3D',
    heading: 'Adornos de Navidad impresos en 3D',
    intro: 'Busca una esfera para colgar del árbol, un pino de sobremesa o una placa para la puerta. Gira las figuras para ver la escena dentro de la esfera y el relieve de las letras.',
    description: 'Decora el árbol y la mesa con esferas, letreros y figuras navideñas impresas en 3D. Compra el adorno o descarga el diseño. Envíos a toda Colombia.',
  },
  ecosistemas: {
    card: 'Ecosistemas',
    heading: 'Ecosistemas en miniatura',
    title: 'Ecosistemas y dioramas en miniatura impresos en 3D',
    intro: 'Sigue a los gatos entre estanterías, levanta la tapa del cofre o gira la rueda del molino. Elige tu maqueta armada o descarga los archivos 3MF con su guía ilustrada.',
    description: 'Seis maquetas con piezas móviles, desde una biblioteca con piano hasta un bosque de setas. Pídelas armadas o descarga los 3MF para imprimir en casa.',
  },
  accesorios: {
    card: 'Accesorios',
    heading: 'Accesorios impresos en 3D',
    title: 'Portacelulares, soportes para PS5 y separadores de libros',
    intro: 'Elige dónde apoyar el celular, guardar los controles o marcar tu última página. Gira cada soporte y retira el objeto de muestra para ver los apoyos.',
    description: 'Portacelulares con forma de bonsái, dragón y pulpo, soportes para controles de PS5, organizadores de videojuegos y separadores de libros en 3D.',
  },
  videojuegos: {
    card: 'Videojuegos',
    heading: 'Figuras de videojuegos impresas en 3D',
    intro: 'Descubre a Teemo y Veigar de League of Legends. Compara las dos poses de Mario y gira las figuras de Link, Kratos y Sonic para ver sus acabados.',
    description: 'Encuentra figuras de Teemo, Veigar, Mario, Sonic, Link y Kratos en 3D. Gíralas para ver los detalles y elige tus favoritas en Colombia.',
  },
  ingenieria: {
    card: 'Ingeniería 3D',
    heading: 'Piezas y soportes mecánicos impresos en 3D',
    title: 'Impresión 3D para ingeniería en Colombia',
    intro: 'Busca soportes para motores NEMA, organizadores de herramientas y piezas para prototipos. Compara las medidas, los diámetros y los puntos de fijación con los de tu montaje.',
    description: 'Impresión 3D de piezas técnicas en Colombia. Compara soportes para motores NEMA 17 y 23, cajas y organizadores de taller o cotiza con un croquis.',
  },
  'blanco-y-negro': {
    card: 'Figuras 3D en blanco y negro',
    heading: 'Figuras y esculturas 3D en blanco y negro',
    title: 'Figuras 3D en blanco y negro',
    intro: 'Compara un castillo en la nieve, otro bajo una luna creciente y una pagoda entre nubes. También puedes explorar los Gatos Yin Yang y el ajedrez de 32 piezas.',
    description: 'Explora figuras 3D en blanco y negro. Elige entre castillos en miniatura, esculturas de sobremesa y un ajedrez con sus 32 piezas.',
  },
};

// Labels in product pages and breadcrumbs retain the original name unless edited.
export const sectionName = section => section?.card_title?.trim() || section?.name || '';

export function collectionCopy(section, count) {
  const copy = Object.hasOwn(sections, section.slug) ? sections[section.slug] : null;
  const heading = copy?.heading || section.name + ' en 3D';
  const intro = copy?.intro || 'Explora las piezas de la colección y elige el acabado. Enviamos a toda Colombia.';
  const result = { heading, card: copy?.card || section.name, title: copy?.title || heading, intro, description: copy?.description || intro };
  if (section.slug === 'blanco-y-negro' && count > 1) {
    result.intro = 'Explora ' + count + ' diseños en blanco y negro. ' + intro;
    result.description = result.description.replace('Explora figuras', 'Explora ' + count + ' figuras');
  }
  return {
    card: section.card_title?.trim() || result.card,
    heading: section.page_heading?.trim() || result.heading,
    intro: section.page_intro?.trim() || result.intro,
    title: section.seo_title?.trim() || result.title,
    description: section.seo_description?.trim() || result.description,
  };
}

const normalize = value => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function accessoryGroup(piece) {
  const key = piece.model?.split('/').pop() || '';
  if (key.startsWith('portacelular-')) return 'Celulares';
  if (key.startsWith('carcasa-') || key.startsWith('soporte-')) return 'Controles';
  if (key.startsWith('separador-')) return 'Lectura';
  if (key === 'organizador-arcade') return 'Juegos';
  return '';
}

function relatedTerms(piece, section) {
  const set = setFor(piece);
  if (set) return 'colección ' + set.search + ' ' + set.pieces.map(([name]) => name).join(' ');
  const key = piece.model?.split('/').pop() || '';
  if (section?.slug === 'ecosistemas') {
    const details = {
      'pasaje-de-los-gatos': 'book nook librería biblioteca libros gato gatitos cajones ventilador pasadizo',
      'biblioteca-del-vals': 'piano de cola escaleras música cajón librería libros',
      'bosque-de-amatista': 'hongos setas joyero alhajero cristales tronco',
      'arrecife-del-nautilo': 'mar océano tesoro cofre pulpo tortuga peces corales concha',
      'molino-de-los-cerezos': 'japón japonés japonesa sakura puente rueda giratoria estanque koi',
      'invernadero-de-colibries': 'pabellón aves pájaros colibrí fuente jardín flores orquídeas',
    };
    return 'miniatura maqueta diorama piezas móviles 3mf ' + (details[key] || '');
  }
  if (section?.slug === 'accesorios') {
    const group = accessoryGroup(piece);
    if (group === 'Celulares') return 'soportes portacelulares celulares teléfonos móviles';
    if (group === 'Controles') return 'controles mandos PS5 DualSense ' +
      (key.startsWith('soporte-') ? 'soportes' : 'carcasas');
    if (group === 'Juegos') return 'cajas juegos físicos videojuegos PS5';
    if (group === 'Lectura') return 'lectura separadores marcapáginas libros';
  }
  if (key === '2b-nier-automata') return '2B NieR Automata YoRHa androide espadas';
  if (key === 'xenomorfo') return 'Alien Xenomorph Alien vs Predator ciencia ficción';
  if (key === 'predator') return 'Depredador Yautja Alien vs Predator dos cabezas intercambiables';
  if (key === 'teemo-explorador' || key === 'veigar-hechicero') return 'LoL';
  if (key === 'hermione-crookshanks' || key === 'harry-potter-hedwig') return 'Harry Potter Hogwarts';
  if (key.startsWith('spider-man-')) {
    const character = key === 'spider-man-simbionte' ? 'Venom traje negro'
      : key === 'spider-man-miles-morales' ? 'capucha verde' : 'Peter Parker mochila auriculares';
    return 'Spiderman Hombre Araña Marvel ' + character;
  }
  if (key === 'repisa-junco') return 'repisas escritorio estante organizador modular a medida cajones audífonos auriculares celular teléfono bandeja';
  if (key.startsWith('repisa-')) return 'repisas castillos bibliotecas estanterías estantes libros';
  if (key.startsWith('castillo-')) return 'castillos decorativos';
  return '';
}

// Match the words visitors see on the cards, including searches like "blanco y negro 3D".
export function catalogSearch(input) {
  const query = normalize(input.trim());
  const words = query.split(/[\s-]+/).filter(word =>
    word && !['de', 'para', 'en', 'y', '3d', 'impresion', 'impresa', 'impresas', 'impreso', 'impresos'].includes(word));
  const generic = /\b(?:3d|impresion|impres[ao]s?)\b/.test(query);
  return (piece, section, group = '') => {
    const card = section ? collectionCopy(section).card : '';
    const extra = isNameTag(piece) ? 'llaveros nombres personalizado personalizados personalizar letras iniciales colores corazon estrella rayo'
      : section?.slug === 'llaveritos' ? 'modo siesta llaveros animales animalitos fijos articulados'
      : group === 'Motores' ? 'soportes para motores' : group;
    const alias = section?.slug === 'llaveritos' && piece.title === 'Pato' ? 'patito amarillo' : '';
    const text = normalize([piece.title, section?.name, card, extra, alias, relatedTerms(piece, section)].join(' '));
    if (text.includes(query)) return true;
    if (!words.length) return generic;
    const compact = text.replace(/[\s-]/g, '');
    // Avoid creating short matches across word boundaries, e.g. "Castillo Luna" for LoL.
    return words.every(word => word.length <= 3 ? text.includes(word) : compact.includes(word));
  };
}
