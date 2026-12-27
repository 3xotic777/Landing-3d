// Each studio portrait belongs to a specific model and its original cover.
// Edited covers and new collections use the images chosen in the panel.
const portraits = [
  [null, 'siesta-01', 'llaveritos'],
  ['giro/jarron-lirio-de-seda', 'jarron-lirio-de-seda', 'lirio'],
  ['giro/escudo-millonarios', 'escudo-millonarios', 'futbol'],
  ['dragon-cristal', 'dragon-cristal', 'cristal'],
  ['giro/mano-anillos', 'mano-anillos', 'joyas'],
  ['giro/spider-man-con-audifonos', 'spider-man-con-audifonos', 'personajes'],
  ['coleccion/esfera-navidena', 'esfera-navidena', 'navidad'],
  ['giro/pasaje-de-los-gatos', 'pasaje-de-los-gatos', 'ecosistemas'],
  ['giro/portacelular-bonsai', 'portacelular-bonsai', 'accesorios'],
  ['giro/link-bosque', 'link-bosque', 'videojuegos'],
  ['giro/escuadra-ranurada', 'escuadra-ranurada', 'ingenieria'],
  ['giro/gato-de-schrodinger', 'gato-de-schrodinger', 'blanco-y-negro'],
];
export const portraitOf = (piece) =>
  portraits.find(
    ([model, source]) =>
      piece.model === model && piece.images[0] === '/media/' + source + '.webp',
  )?.[2];
export const portraitUrl = (name) => '/colecciones/' + name + '.webp';

// Reserve the group portrait for the collection wall. In the viewer the
// placeholder must show the selected model alone, even on wide screens.
export function collectionPanorama(art, pieces) {
  if (art !== 'blanco-y-negro') return null;
  const models = ['taza-flotante', 'jarron-de-tulipanes', 'banca-de-corazones-con-farol'];
  if (!models.every(key => pieces.some(p => p.model === 'giro/' + key))) return null;
  return { src: portraitUrl(art + '-panorama'), media: '(min-width: 721px)', caption: 'Esculturas de sobremesa' };
}
