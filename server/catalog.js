import { createClient } from '@supabase/supabase-js';
import { publishableKey, queryCatalog, supabaseUrl } from '../src/catalog-data.js';
import { piecePath } from '../src/catalog-paths.js';
import { catalogPage, sitemap } from './pages.js';
import { publicReviews } from '../src/review-data.js';

const db = createClient(supabaseUrl, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

export const publicCatalog = () => queryCatalog(db);

// Only accept catalog paths. Keep /admin, /cotizar, files and API functions separate.
export function matchPath(pathname) {
  if (pathname === '/sitemap.xml') return { map: true };
  const parts = /^\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/.exec(pathname);
  if (!parts || ['api', 'admin', 'cotizar', 'pago', 'devoluciones'].includes(parts[1])) return null;
  return { section: parts[1], piece: parts[2] };
}

// Resolve a former public URL only if its replacement is actually in the catalog.
const movedModels = new Map([
  ['videojuegos/carcasa-brisa-tropical', 'giro/carcasa-brisa-tropical'],
  ['videojuegos/soporte-costa-neon', 'giro/soporte-costa-neon'],
  ['videojuegos/carcasa-pixel-rush', 'giro/carcasa-pixel-rush'],
  ['videojuegos/soporte-portal-arcade', 'giro/soporte-portal-arcade'],
  ['hogar-decoracion-y-plantas/jarron-marea', 'giro/jarron-lirio-de-seda'],
]);

export function replacementPath(data, route) {
  const model = movedModels.get(route.section + '/' + route.piece);
  if (!model) return null;
  const item = data.pieces.find(p => p.model === model);
  const category = item && data.sections.find(s => s.id === item.section_id);
  return category ? piecePath(category, item) : null;
}

export async function respond(req, res, route, template) {
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  function fail(code, message) {
    res.statusCode = code;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="es-CO"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      message + ' | Capa a Capa 3D</title><h1>' + message + '</h1><a href="/#catalogo">Ver colecciones</a></html>');
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.setHeader('Allow', 'GET, HEAD');
    return fail(405, 'Método no permitido');
  }
  if (!route) return fail(404, 'Página no encontrada');
  try {
    const data = await publicCatalog();
    let body;
    if (route.map) {
      body = sitemap(data);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    } else {
      const section = data.sections.find(s => s.slug === route.section);
      const piece = route.piece && data.pieces.find(p => p.section_id === section?.id && p.slug === route.piece);
      if (!section || (route.piece && !piece)) {
        const target = replacementPath(data, route);
        if (!target) return fail(404, 'Página no encontrada');
        res.statusCode = 308;
        res.setHeader('Location', target);
        return res.end();
      }
      const current = piece || data.pieces.find(p => p.section_id === section.id);
      const [html, reviews] = await Promise.all([template(), current && publicReviews(db, current.id)]);
      body = catalogPage(html, data, section, piece, reviews);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
    // Prices can change in the panel or at midnight, independently of a deploy.
    res.setHeader('Vercel-CDN-Cache-Control', route.map ? 'public, s-maxage=120, stale-while-revalidate=300' : 'no-store');
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    console.error('No se pudo mostrar el catálogo', err.message);
    res.setHeader('Retry-After', '60');
    fail(503, 'El catálogo no está disponible en este momento');
  }
}
