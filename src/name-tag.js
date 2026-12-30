// Stable identifiers. Append options without reordering saved carts and workshop tickets.
export const nameId = '05394a64-2ba9-4ab5-a016-87e755cbf4a6';
export const isNameTag = piece => piece?.id === nameId;
export const namePrice = 7000;
export const maxLetters = 14;
export const tagStyles = ['Firma', 'Burbuja', 'Bloque'];
export const tagMarks = ['Sin adorno', 'Corazón', 'Estrella', 'Rayo'];
export const tagColors = [
  ['Nata', '#FFF5E2'], ['Tinta', '#2A2837'], ['Cereza', '#D94263'], ['Chicle', '#FFA9C3'],
  ['Mandarina', '#E86D2A'], ['Amarillo sol', '#FFD043'], ['Hoja', '#63AB68'],
  ['Menta', '#73DECD'], ['Jade', '#239F89'], ['Humo', '#8793B0'],
];
export const nameExamples = [
  { name: 'Valentina', style: 0, base: 2, letters: 0, mark: 1 },
  { name: 'Mateo', style: 1, base: 7, letters: 1, mark: 2 },
  { name: 'Juan José', style: 2, base: 1, letters: 5, mark: 3 },
  { name: 'Sofía', style: 1, base: 3, letters: 2, mark: 1 },
];

export const cleanName = value => value.normalize('NFC').trim().replace(/ +/g, ' ');
export const validName = value => typeof value === 'string' && value.length <= maxLetters &&
  /^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+)*$/i.test(value) && cleanName(value) === value;
const option = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
export const validTag = tag => validName(tag?.name) && option(tagStyles, tag.style) &&
  option(tagColors, tag.base) && option(tagColors, tag.letters) && tag.base !== tag.letters &&
  option(tagMarks, tag.mark);
export const printedName = tag => tag.style === 2 ? tag.name.toUpperCase() : tag.name;
export const tagLabel = tag => '«' + printedName(tag) + '» · ' + tagStyles[tag.style] +
  ' · Base ' + tagColors[tag.base][0] + ' · Letras ' + tagColors[tag.letters][0] + ' · ' + tagMarks[tag.mark];

export function nameKey(tag) {
  if (tag.variant !== 'name' || tag.slots !== undefined || !validTag(tag)) return null;
  const hex = Array.from(tag.name, c => c.charCodeAt(0).toString(16)).join('');
  return 'n' + tag.style + tag.base + tag.letters + tag.mark + hex + '-';
}

export function decodeNameKey(value) {
  const match = /^n(\d)(\d)(\d)(\d)((?:[0-9a-f]{2}){1,14})-([1-9][0-9]?)$/.exec(value);
  if (!match) return null;
  const [, style, base, letters, mark, hex, quantity] = match;
  const name = hex.match(/../g).map(c => String.fromCharCode(parseInt(c, 16))).join('');
  const line = { variant: 'name', pieceId: nameId, name, style: +style, base: +base,
    letters: +letters, mark: +mark, quantity: +quantity };
  return validTag(line) ? line : null;
}
