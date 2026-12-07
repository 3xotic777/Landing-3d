import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import '@fontsource-variable/dm-sans/index.css';
import './style.css';
import { createClient } from '@supabase/supabase-js';

export const supabaseUrl = 'https://iindykfyuxwsxlzcakul.supabase.co';
export const db = createClient(
  supabaseUrl,
  'sb_publishable_QSN1xzgoBHTqVbA0ofbynQ_xNP-il8L',
);
export const whatsapp = 'https://wa.me/573115482946?utm_source=chatgpt.com';
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  right: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  left: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  orbit: '<ellipse cx="12" cy="13" rx="10" ry="5" transform="rotate(-15 12 13)"/><path d="m15 4 2 4-4 1"/>',
  upRight: '<path d="M6 18 18 6M7 6h11v11"/>',
  down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m4 6 8 6 8-6"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
  chat: '<path d="M21 11.5a9 9 0 0 1-13.6 7.7L3 20.5l1.2-4.3A9 9 0 1 1 21 11.5Z"/><path d="M8.5 7.5c-.6 1.9.6 4 2.3 5.5 1.7 1.5 3.3 2.3 5 1.5l.2-1.3-2-1-1.1.8c-1.2-.7-2.3-1.7-2.8-2.8l.6-.9-.9-1.9Z" stroke-width="1.15"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10"/>',
  sliders:
    '<path d="M3 7h7m5 0h6M3 17h2m5 0h11"/><circle cx="12.5" cy="7" r="2.5"/><circle cx="7.5" cy="17" r="2.5"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5m-20 5 10 5 10-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
};
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[name] || '') +
  '</svg>';
export function icons(root = document) {
  root
    .querySelectorAll('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}
export function el(tag, cls, content) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (content != null) node.textContent = content;
  return node;
}
export function imageUrl(path) {
  if (typeof path !== 'string') return '';
  if (/^\/media\/[\w.-]+$/.test(path)) return path;
  if (/^uploads\/[\w.-]+$/.test(path))
    return db.storage.from('catalogo').getPublicUrl(path).data.publicUrl;
  return '';
}
export async function catalog() {
  const [sections, pieces] = await Promise.all([
    db
      .from('catalog_sections')
      .select('*')
      .order('position')
      .order('name')
      .order('id'),
    db
      .from('catalog_pieces')
      .select('*')
      .order('position')
      .order('created_at', { ascending: false })
      .order('id'),
  ]);
  if (sections.error || pieces.error) throw sections.error || pieces.error;
  return { sections: sections.data, pieces: pieces.data };
}
