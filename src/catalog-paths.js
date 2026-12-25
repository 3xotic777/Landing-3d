// Use the same addresses in the viewer, the server-rendered pages and the sitemap.
function slug(title) {
  return title.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function uniqueSlug(name, id, used) {
  const value = slug(name);
  let path = value || 'pieza-' + id;
  while (used.has(path)) path += '-' + id;
  used.add(path);
  return path;
}

export function withPaths({ sections, pieces }) {
  const used = new Set(['api', 'admin', 'cotizar', 'pago', 'devoluciones', 'assets', 'media', 'colecciones']);
  const bySection = new Map();
  for (const section of sections) {
    section.slug = uniqueSlug(section.name, section.id, used);
    bySection.set(section.id, { slug: section.slug, used: new Set() });
  }
  for (const piece of pieces) {
    const section = bySection.get(piece.section_id);
    piece.sectionSlug = section?.slug;
    piece.slug = uniqueSlug(piece.title, piece.id, section?.used ?? new Set());
  }
  return { sections, pieces };
}

export const sectionPath = (section) => '/' + (section.slug || slug(section.name)) + '/';
export const piecePath = (section, piece) =>
  sectionPath(section) + (piece.slug || slug(piece.title)) + '/';
