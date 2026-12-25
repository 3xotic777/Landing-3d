import { siestaCount } from './siesta.js';

// Slugs identify existing collections. Editing the display copy never changes their URLs.
const sections = {
  llaveritos: {
    card: 'Llaveritos',
    heading: 'Llaveritos',
    title: 'Llaveritos de animales en 3D · Modo Siesta',
    intro: 'Modo Siesta reúne ' + siestaCount + ' animalitos de 4 a 5 cm. Elige tus favoritos, fijos o articulados, y llévalos juntos en un solo pedido.',
    description: 'Llaveritos de animales impresos en 3D. Elige pato, panda, pingüino, capibara y más, en blanco o a color. Combina varios en un solo envío a cualquier lugar de Colombia.',
  },
  'hogar-decoracion-y-plantas': {
    card: 'Macetas y decoración',
    heading: 'Macetas y decoración impresas en 3D',
    intro: 'Compara las macetas con forma de dinosaurio, gato o manos y revisa sus medidas. También encontrarás jarrones, bandejas y organizadores para la casa.',
    description: 'Elige una maceta impresa en 3D, un jarrón o una bandeja para tu casa. Revisa las medidas y los colores. Envío gratis en Bogotá.',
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
    intro: 'Gira el Ángel del ocaso para ver sus alas y su corazón de ámbar. También encontrarás a Frieren, Goku y Paimon. Pide tu figura con diseño, en un solo color para pintarla o descarga el modelo 3D.',
    description: 'Figuras de colección impresas en 3D. Descubre a Goku, Frieren, Kuromi y más personajes. Pide tu figura en Colombia o descarga el modelo para imprimir.',
  },
  navidad: {
    card: 'Navidad en 3D',
    heading: 'Adornos de Navidad impresos en 3D',
    intro: 'Busca una esfera para colgar del árbol, un pino de sobremesa o una placa para la puerta. Gira las figuras para ver la escena dentro de la esfera y el relieve de las letras.',
    description: 'Decora el árbol y la mesa con esferas, letreros y figuras navideñas impresas en 3D. Compra el adorno o descarga el diseño. Envíos a toda Colombia.',
  },
  halloween: {
    card: 'Halloween 3D',
    heading: 'Figuras de Halloween impresas en 3D',
    intro: 'Compara la calavera y la bruja del gran sombrero. Elige la figura con los colores de la imagen, pídela en un tono para pintarla o imprime el diseño en casa.',
    description: 'Calavera y bruja con sombrero para decorar en Halloween. Elige tu figura impresa en 3D o su archivo digital. Envío gratis en Bogotá.',
  },
  videojuegos: {
    card: 'Videojuegos',
    heading: 'Figuras de videojuegos y soportes para controles en 3D',
    intro: 'Compara las figuras pintadas a mano de Link, Kratos y Sonic con los diseños en varios colores. Para elegir una carcasa o un soporte, revisa primero el modelo de tu control.',
    description: 'Explora figuras de videojuegos impresas en 3D, acabados pintados a mano, soportes y carcasas para controles. Compra en línea desde Colombia.',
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
    intro: 'Descubre los Gatos Yin Yang y el ajedrez de 32 piezas. Pide la figura impresa con envío gratis en Bogotá o descarga los archivos STL y 3MF para imprimirla tú.',
    description: 'Explora figuras 3D en blanco y negro. Compra la pieza impresa con envío gratis en Bogotá o descarga el diseño en STL y 3MF.',
  },
};

export function collectionCopy(section, count) {
  const copy = Object.hasOwn(sections, section.slug) ? sections[section.slug] : null;
  const heading = copy?.heading || section.name + ' en 3D';
  const intro = copy?.intro || 'Explora las piezas de la colección y elige el acabado. Enviamos a toda Colombia.';
  const result = { heading, card: copy?.card || section.name, title: copy?.title || heading, intro, description: copy?.description || intro };
  if (section.slug === 'blanco-y-negro' && count > 1) {
    result.intro = 'Explora ' + count + ' diseños en blanco y negro. ' + intro;
    result.description = result.description.replace('Explora figuras', 'Explora ' + count + ' figuras');
  }
  return result;
}

const normalize = value => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Match the words visitors see on the cards, including searches like "blanco y negro 3D".
export function catalogSearch(input) {
  const query = normalize(input.trim());
  const words = query.split(/[\s-]+/).filter(word =>
    word && !['de', 'para', 'en', 'y', '3d', 'impresion', 'impresa', 'impresas', 'impreso', 'impresos'].includes(word));
  const generic = /\b(?:3d|impresion|impres[ao]s?)\b/.test(query);
  return (piece, section, group = '') => {
    const card = section ? collectionCopy(section).card : '';
    const extra = section?.slug === 'llaveritos' ? 'modo siesta llaveros animales animalitos fijos articulados'
      : group === 'Motores' ? 'soportes para motores' : group;
    const alias = section?.slug === 'llaveritos' && piece.title === 'Pato' ? 'patito amarillo' : '';
    const text = normalize([piece.title, section?.name, card, extra, alias].join(' '));
    if (text.includes(query)) return true;
    if (!words.length) return generic;
    const compact = text.replace(/[\s-]/g, '');
    return words.every(word => compact.includes(word));
  };
}
