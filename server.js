import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from './src/routes/apiRouter.js';
import { JsonStore } from './src/storage/jsonStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const SEED_PATH = path.join(__dirname, 'data', 'seed.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

export function createAppServer(options = {}) {
  const store = new JsonStore(options.dbPath || DB_PATH, options.seedPath || SEED_PATH);
  store.ensureInitialized();

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (reqUrl.pathname.startsWith('/api/')) {
      return handleApiRequest(req, res, store);
    }

    const safeRel = reqUrl.pathname === '/' ? 'index.html' : reqUrl.pathname.replace(/^\/+/, '');
    const resolved = path.resolve(PUBLIC_DIR, safeRel);
    if (!resolved.startsWith(PUBLIC_DIR) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 - Sahifa topilmadi');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });

  return { server, store };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
const { server: defaultServer } = createAppServer();

if (isMain) {
  const PORT = Number(process.env.PORT || 3010);
  defaultServer.listen(PORT, '127.0.0.1', () => {
    console.log(`MARKAZ-96 (P10) server ishga tushdi: http://127.0.0.1:${PORT}`);
  });
}

export default defaultServer;
