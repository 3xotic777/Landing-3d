import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { matchPath, respond } from '../server/catalog.js';

const template = () => readFile(join(process.cwd(), 'dist', 'index.html'), 'utf8');

export default function handler(req, res) {
  const url = new URL(req.url, 'https://capaco3d.com');
  const path = url.pathname === '/api/catalogo' ? url.searchParams.get('path') : url.pathname;
  return respond(req, res, matchPath(path), template);
}
