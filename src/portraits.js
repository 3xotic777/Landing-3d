// Each studio portrait belongs to a specific model and its original cover.
// Edited covers and new collections use the images chosen in the panel.
const portraits = [
  ['marea', 'marea', 'marea'],
  ['giro/escudo-millonarios', 'escudo-millonarios', 'futbol'],
  ['dragon-cristal', 'dragon-cristal', 'cristal'],
  ['giro/mano-anillos', 'mano-anillos', 'joyas'],
  ['coleccion/figura-anime', 'figura-anime', 'personajes'],
  ['coleccion/esfera-navidena', 'esfera-navidena', 'navidad'],
  ['calavera', 'calavera', 'halloween'],
  ['giro/link-bosque', 'link-bosque', 'videojuegos'],
  ['giro/escuadra-ranurada', 'escuadra-ranurada', 'ingenieria'],
];
export const portraitOf = (piece) =>
  portraits.find(
    ([model, source]) =>
      piece.model === model && piece.images[0] === '/media/' + source + '.webp',
  )?.[2];
export const portraitUrl = (name) => '/colecciones/' + name + '.webp';
