import { withPaths } from './catalog-paths.js';

export const whatsapp = 'https://wa.me/573115482946?utm_source=chatgpt.com';
export const supabaseUrl = 'https://iindykfyuxwsxlzcakul.supabase.co';
export const publishableKey = 'sb_publishable_QSN1xzgoBHTqVbA0ofbynQ_xNP-il8L';

export function imageUrl(path) {
  if (typeof path !== 'string') return '';
  if (/^\/media\/[\w.-]+$/.test(path)) return path;
  if (/^uploads\/[\w.-]+$/.test(path))
    return supabaseUrl + '/storage/v1/object/public/catalogo/' + path;
  return '';
}
export async function queryCatalog(db) {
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
  return withPaths({ sections: sections.data, pieces: pieces.data });
}
