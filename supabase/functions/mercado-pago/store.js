import { promotionQuery } from '../../../src/catalog-data.js';

// The function owns its server client. A visitor's Authorization header never reaches it.
export function orderStore(db, catalog) {
  const table = () => db.from('shop_orders');
  function unwrap({ data, error }) {
    if (error) throw new Error('storage');
    return data;
  }
  async function byId(id) {
    return unwrap(await table().select('*').eq('id', id).maybeSingle());
  }
  const products = () => catalog.from('catalog_pieces')
    .select('id,title,images,model,section_id,price_single,price_design,price_digital,catalog_sections(name)');
  function priced(row, promotions) {
    if (!row?.catalog_sections?.name) return null;
    // Match the canonical category, including the single-color rule for Ingeniería.
    const name = row.catalog_sections.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    return { ...row, sectionSlug: name, promotions };
  }
  return {
    async fileExists(path) {
      const { data, error } = await db.storage.from('print-files').exists(path);
      return !error && data === true;
    },
    async sign(path) {
      const file = path.split('/')[0] + '.zip';
      const { signedUrl } = unwrap(await db.storage.from('print-files')
        .createSignedUrl(path, 90, { download: file }));
      return signedUrl;
    },
    async piece(id) {
      const [result, promotions] = await Promise.all([
        products().eq('id', id).maybeSingle(),
        promotionQuery(catalog),
      ]);
      return priced(unwrap(result), unwrap(promotions));
    },
    async pieces(ids) {
      const [result, promotions] = await Promise.all([
        products().in('id', ids),
        promotionQuery(catalog),
      ]);
      const offers = unwrap(promotions);
      return unwrap(result).map(row => priced(row, offers)).filter(Boolean);
    },
    byId,
    async byPayment(id) {
      return unwrap(await table().select('*').eq('mp_order_id', id).maybeSingle());
    },
    async save(row) {
      const result = await table().insert(row).select().single();
      if (result.error?.code === '23505') {
        const existing = await byId(row.id);
        if (existing?.mp_order_id === row.mp_order_id) return existing;
      }
      return unwrap(result);
    },
    async update(row, status, timestamp) {
      // Conditional writes prevent a delayed notification from reverting a newer refund.
      if (Date.parse(timestamp) < Date.parse(row.mp_updated_at)) return row;
      const updated = unwrap(await table().update({ status, mp_updated_at: timestamp })
        .eq('id', row.id).eq('mp_updated_at', row.mp_updated_at).eq('status', row.status)
        .select('*').maybeSingle());
      return updated || await byId(row.id);
    },
  };
}
