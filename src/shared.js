import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import '@fontsource-variable/dm-sans/index.css';
import './style.css';
import { createClient } from '@supabase/supabase-js';
import { icon } from './icons.js';
import { supabaseUrl, publishableKey, queryCatalog } from './catalog-data.js';
export { imageUrl, supabaseUrl } from './catalog-data.js';
export { icon };

export const db = createClient(supabaseUrl, publishableKey);
export const whatsapp = 'https://wa.me/573115482946?utm_source=chatgpt.com';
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
export async function catalog() {
  const initial = document.getElementById('catalog-data');
  return initial ? JSON.parse(initial.textContent) : queryCatalog(db);
}
