export const imageLimit = 4 * 1024 * 1024;
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const imageHint = 'Elige una imagen JPG, PNG o WebP de hasta 4 MB.';
export const phoneHint = 'Escribe un celular válido. Puedes incluir el indicativo del país.';

export function validPhone(text) {
  return typeof text === 'string' && text.length <= 28
    && /^\+?[\d ().-]+$/.test(text)
    && /^\d{7,15}$/.test(text.replace(/\D/g, ''));
}
