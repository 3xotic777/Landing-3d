// Use the same addresses in the viewer, the server-rendered pages and the sitemap.
function slug(title) {
  return title.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function uniqueSlug(name, id, used) {
  const value = slug(name);
  const path = !value || used.has(value) ? (value || 'pieza') + '-' + id : value;
  used.add(path);
  return path;
}

export function withPaths({ sections, pieces }) {
  const used = new Set(['api', 'admin', 'cotizar', 'assets', 'media', 'colecciones']);
  const bySection = new Map();
  for (const section of sections) {
    section.slug = uniqueSlug(section.name, section.id, used);
    bySection.set(section.id, new Set());
  }
  for (const piece of pieces) {
    piece.slug = uniqueSlug(piece.title, piece.id, bySection.get(piece.section_id) ?? new Set());
  }
  return { sections, pieces };
}

export const sectionPath = (section) => '/' + (section.slug || slug(section.name)) + '/';
export const piecePath = (section, piece) =>
  sectionPath(section) + (piece.slug || slug(piece.title)) + '/';
