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
export const promotionQuery = db => db.from('catalog_promotions').select('*')
  .order('created_at', { ascending: false }).order('id');
export const sectionQuery = db => db.from('catalog_sections').select('*')
  .order('position').order('name').order('id');

// Keep one copy of the campaigns in the server snapshot, even for a site-wide sale.
export function bindPromotions(data) {
  for (const piece of data.pieces) piece.promotions = data.promotions || [];
  return data;
}

export async function queryCatalog(db) {
  const [sections, pieces, promotions] = await Promise.all([
    sectionQuery(db),
    db
      .from('catalog_pieces')
      .select('*')
      .order('position')
      .order('created_at', { ascending: false })
      .order('id'),
    promotionQuery(db),
  ]);
  const error = sections.error || pieces.error || promotions.error;
  if (error) throw error;
  const data = withPaths({ sections: sections.data, pieces: pieces.data });
  return bindPromotions({ ...data, promotions: promotions.data });
}
