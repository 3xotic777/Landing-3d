import { collectionCopy } from './collections.js';
import { sectionPoster } from './catalog-media.js';

// Recompute defaults for the chosen artwork. Saving a different field must not
// freeze the count of designs, a piece title or the automatic cover.
export function sectionDefaults({ name, slug, id }, pieces, source, previewSrc) {
  const section = { name, slug, id, ...source };
  const copy = collectionCopy(section, pieces.length);
  const poster = sectionPoster(section, pieces, { previewSrc });
  return {
    card_title: copy.card, card_caption: poster.caption, cover_alt: poster.alt,
    page_heading: copy.heading, page_intro: copy.intro,
    seo_title: copy.title, seo_description: copy.description,
  };
}

export function sectionOverrides(fields, defaults) {
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
    const text = fields[key].trim();
    return [key, text && text !== fallback ? text : null];
  }));
}

export function sectionOrder(sections) {
  return {
    ordered_ids: sections.map(section => section.id),
    expected_revisions: sections.map(section => section.revision),
  };
}
