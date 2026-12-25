// The permanent catalog ID ties each sleeping animal to its display mesh.
const prefix = '8c6b4680-e46d-4f1e-bc23-c78e3b0000';
const twoDigits = n => String(n).padStart(2, '0');
export const siestaId = number => prefix + twoDigits(number);
export const isSiestaNumber = n => Number.isInteger(n) && n >= 1 && n <= models.length;
export function siestaNumber(piece) {
  if (!piece?.id?.startsWith(prefix)) return 0;
  const n = Number(piece.id.slice(prefix.length));
  return isSiestaNumber(n) && siestaId(n) === piece.id ? n : 0;
}

export const siestaImage = (number, fixed = false, white = false) =>
  '/media/siesta-' + twoDigits(number) + (fixed ? '-fijo' : '') + (white ? '-blanco' : '') + '.webp';

export const siestaPrice = 5000;
export const siestaModel = piece => models[siestaNumber(piece) - 1];
const models = [
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Nata', '#FFF5E2'], ['Tinta', '#2A2837'], ['Rosa té', '#FC9AA0']] }, // Panda
  { size: '4,7 × 2,8 × 2,2 cm', inks: [['Noche', '#242535'], ['Blanco luna', '#F6F6FF']] }, // Pingüino
  { size: '4,6 × 2,7 × 2,2 cm', inks: [['Miel', '#ECA347'], ['Rosa té', '#FC9AA0'], ['Nata', '#FFF5E2'], ['Avellana', '#995031']] }, // Gato atigrado
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Miel', '#ECA347'], ['Rosa té', '#FC9AA0'], ['Nata', '#FFF5E2'], ['Tinta', '#2A2837']] }, // Corgi
  { size: '4,6 × 2,7 × 2,3 cm', inks: [['Nata', '#FFF5E2'], ['Rosa té', '#FC9AA0'], ['Trufa', '#4D3031']] }, // Conejo
  { size: '4,7 × 3,0 × 2,2 cm', inks: [['Humo', '#8793B0'], ['Nata', '#FFF5E2'], ['Noche', '#242535'], ['Rosa té', '#FC9AA0']] }, // Koala
  { size: '4,8 × 2,7 × 2,2 cm', inks: [['Chicle', '#FFA9C3'], ['Cereza', '#D94263'], ['Trufa', '#4D3031'], ['Guayaba', '#FF7071']] }, // Cerdito
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Paprika', '#C84E35'], ['Trufa', '#4D3031'], ['Nata', '#FFF5E2'], ['Miel', '#ECA347']] }, // Panda rojo
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Canela', '#BF7245'], ['Trufa', '#4D3031'], ['Mango', '#FFAE2D'], ['Hoja', '#63AB68']] }, // Capibara
  { size: '4,6 × 3,0 × 2,2 cm', inks: [['Hoja', '#63AB68'], ['Pistacho', '#C5DE83'], ['Trufa', '#4D3031'], ['Rosa té', '#FC9AA0']] }, // Rana
  { size: '4,7 × 3,4 × 2,2 cm', inks: [['Chicle', '#FFA9C3'], ['Trufa', '#4D3031'], ['Guayaba', '#FF7071'], ['Nata', '#FFF5E2']] }, // Ajolote
  { size: '4,7 × 3,5 × 2,2 cm', inks: [['Menta', '#73DECD'], ['Musgo', '#377660'], ['Tinta', '#2A2837'], ['Hoja', '#63AB68']] }, // Tortuga marina
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Mandarina', '#E86D2A'], ['Trufa', '#4D3031'], ['Nata', '#FFF5E2']] }, // Zorro
  { size: '4,7 × 2,7 × 2,2 cm', inks: [['Humo', '#8793B0'], ['Noche', '#242535'], ['Nata', '#FFF5E2']] }, // Mapache
  { size: '4,9 × 2,7 × 2,2 cm', inks: [['Avellana', '#995031'], ['Crema', '#FFE3A7'], ['Trufa', '#4D3031'], ['Rosa té', '#FC9AA0']] }, // Nutria
  { size: '4,6 × 2,8 × 2,2 cm', inks: [['Canela', '#BF7245'], ['Crema', '#FFE3A7'], ['Trufa', '#4D3031'], ['Rosa té', '#FC9AA0']] }, // Perezoso
  { size: '4,7 × 2,9 × 2,2 cm', inks: [['Mango', '#FFAE2D'], ['Trufa', '#4D3031'], ['Nata', '#FFF5E2'], ['Rosa té', '#FC9AA0']] }, // Abeja
  { size: '4,7 × 2,8 × 2,2 cm', inks: [['Avellana', '#995031'], ['Nata', '#FFF5E2'], ['Canela', '#BF7245'], ['Trufa', '#4D3031'], ['Mango', '#FFAE2D']] }, // Búho
  { size: '4,6 × 3,0 × 2,2 cm', inks: [['Uva', '#694393'], ['Noche', '#242535'], ['Lila', '#C3A3F6'], ['Nata', '#FFF5E2']] }, // Murciélago
  { size: '4,9 × 2,8 × 2,2 cm', inks: [['Jade', '#239F89'], ['Menta', '#73DECD'], ['Trufa', '#4D3031'], ['Crema', '#FFE3A7']] }, // Dragón
  { size: '5 × 3 × 2,2 cm', inks: [['Amarillo sol', '#FFD043'], ['Tinta', '#2A2837'], ['Rosa té', '#FC9AA0'], ['Papaya', '#FF8027']] }, // Pato
];
export const siestaCount = models.length;
