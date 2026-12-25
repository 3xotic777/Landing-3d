import { defineConfig } from 'vite';
import { readFile } from 'node:fs/promises';
import { matchPath, publicCatalog, respond } from './server/catalog.js';
import { homeWithLinks, quoteWithExamples } from './server/pages.js';
let buildCatalog;

function catalogMiddleware(template) {
  return (req, res, next) => {
    const route = matchPath(new URL(req.url, 'http://localhost').pathname);
    if (!route) return next();
    return respond(req, res, route, template);
  };
}

export default defineConfig({
  plugins: [{
    name: 'catalogo',
    async transformIndexHtml(html, ctx) {
      if (ctx.path !== '/index.html' && ctx.path !== '/cotizar/index.html') return;
      const data = ctx.server ? await publicCatalog() : await (buildCatalog ??= publicCatalog());
      return ctx.path === '/index.html' ? homeWithLinks(html, data) : quoteWithExamples(html, data);
    },
    configureServer(server) {
      server.middlewares.use(catalogMiddleware(async () =>
        server.transformIndexHtml('/index.html', await readFile('index.html', 'utf8'))));
    },
    configurePreviewServer(server) {
      server.middlewares.use(catalogMiddleware(() => readFile('dist/index.html', 'utf8')));
    },
  }],
  build: {
    rolldownOptions: {
      input: { home: 'index.html', admin: 'admin/index.html', quote: 'cotizar/index.html',
        payment: 'pago/index.html', returns: 'devoluciones/index.html' },
    },
  },
});
