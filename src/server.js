import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PORT, READ_ONLY, ROOT } from './config.js';
import { HttpError, describe } from './errors.js';
import { isAuthed, login, logout } from './auth.js';
import { checkName, segments } from './paths.js';
import * as ops from './ops.js';
import * as read from './read.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// ---------- static files: a fixed list, loaded once ----------
const statics = new Map();
const addStatic = (url, file, type) => statics.set(url, { body: fs.readFileSync(file), type });
const pub = (f) => path.join(here, '../public', f);
addStatic('/', pub('index.html'), 'text/html; charset=utf-8');
addStatic('/app.js', pub('app.js'), 'text/javascript; charset=utf-8');
addStatic('/style.css', pub('style.css'), 'text/css; charset=utf-8');
addStatic('/icon.svg', pub('icon.svg'), 'image/svg+xml');
addStatic('/font.woff2', path.join(here, '../node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'), 'font/woff2');

// ---------- helpers ----------
const json = (res, body, status = 200) => {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': buf.length, 'Cache-Control': 'no-store' }).end(buf);
};
async function body(req, max = 16 * 1024 * 1024) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    if ((n += c.length) > max) throw new HttpError(413, 'That request is too large.');
    chunks.push(c);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (v && typeof v === 'object') return v;
  } catch { /* fall through */ }
  throw new HttpError(400, 'Invalid request.');
}
function strings(v) {
  if (!Array.isArray(v) || !v.length || v.some((s) => typeof s !== 'string')) throw new HttpError(400, 'Nothing selected.');
  return v;
}
const closed = (res) => { const c = new AbortController(); res.on('close', () => c.abort()); return c.signal; };

const tickets = new Map(); // short-lived, single-use zip downloads

// ---------- routes ----------
const routes = {
  'GET /api/list': async ({ q, res }) => json(res, { entries: await read.list('/' + segments(q('path') ?? '').join('/')) }),
  'GET /api/storage': async ({ res }) => json(res, { pools: await read.storage(), readOnly: READ_ONLY }),
  'GET /api/search': async ({ q, res }) => json(res, await read.search('/' + segments(q('path') ?? '').join('/'), q('q') ?? '', closed(res))),
  'GET /api/file': ({ req, res, q }) => read.sendFile(req, res, q('path') ?? '', q('download') === '1'),
  'GET /api/thumb': ({ req, res, q }) => read.thumb(req, res, q('path') ?? ''),
  'GET /api/text': async ({ res, q }) => json(res, await read.readText(q('path') ?? '')),
  'GET /api/trash': async ({ res }) => json(res, { entries: await ops.listTrash() }),
  'GET /api/jobs': async ({ res }) => json(res, { jobs: ops.listJobs() }),
  'POST /api/size': async ({ req, res }) => { const signal = closed(res); json(res, await read.size(strings((await body(req)).paths), signal)); },
  'POST /api/zip': async ({ req, res }) => {
    const paths = strings((await body(req)).paths);
    paths.forEach(segments);
    const id = crypto.randomBytes(16).toString('hex');
    tickets.set(id, paths);
    setTimeout(() => tickets.delete(id), 60_000).unref();
    json(res, { id });
  },
  'GET /api/zip': async ({ res, q }) => {
    const paths = tickets.get(q('id'));
    if (!paths) throw new HttpError(404, 'This download link has expired.');
    tickets.delete(q('id'));
    const name = paths.length === 1 ? segments(paths[0]).at(-1) ?? 'files' : 'files';
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename*=UTF-8''${read.encodeRFC5987(name)}.zip` });
    await read.zip(res, paths, closed(res));
  },
  // A display setting, not a file change, so it also works in read-only mode.
  'POST /api/label': async ({ req, res }) => { const b = await body(req); await read.setLabel(strings(b.shares), b.label); json(res, {}); },
  'POST /api/jobs/cancel': async ({ req, res }) => { ops.cancelJob((await body(req)).id); json(res, {}); },
};

const writes = {
  'PUT /api/upload': async ({ req, res, q }) => {
    const rel = segments(q('name') ?? '');
    if (!rel.length) throw new HttpError(400, 'Invalid file name.');
    rel.forEach(checkName);
    await ops.upload(req, q('path') ?? '', rel, q('conflict'));
    json(res, {});
  },
  'PUT /api/text': async ({ req, res }) => { const b = await body(req); json(res, await read.writeText(b.path, b.text, b.mtime)); },
  'POST /api/conflicts': async ({ req, res }) => { const b = await body(req); json(res, { names: await ops.conflicts(b.target, strings(b.names).map((n) => segments(n).join('/'))) }); },
  'POST /api/folder': async ({ req, res }) => { const b = await body(req); await ops.makeFolder(b.path, checkName(b.name)); json(res, {}); },
  'POST /api/newfile': async ({ req, res }) => { const b = await body(req); await ops.makeFile(b.path, checkName(b.name)); json(res, {}); },
  'POST /api/rename': async ({ req, res }) => { const b = await body(req); await ops.rename(b.path, checkName(b.name)); json(res, {}); },
  'POST /api/copy': async ({ req, res }) => { const b = await body(req); json(res, await ops.transfer('copy', strings(b.paths), b.target, b.conflict)); },
  'POST /api/move': async ({ req, res }) => { const b = await body(req); json(res, await ops.transfer('move', strings(b.paths), b.target, b.conflict)); },
  'POST /api/trash': async ({ req, res }) => json(res, ops.toTrash(strings((await body(req)).paths))),
  'POST /api/trash/restore': async ({ req, res }) => json(res, ops.restoreAll(strings((await body(req)).ids))),
  'POST /api/trash/purge': async ({ req, res }) => json(res, ops.purge(strings((await body(req)).ids))),
};

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (url.pathname === '/healthz') return json(res, { ok: true });
  const file = method === 'GET' && statics.get(url.pathname);
  if (file) {
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': file.body.length, 'Cache-Control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : file.body);
  }

  // Other sites cannot set this header without a CORS preflight, which we never grant.
  if (method !== 'GET' && req.headers['x-drivebay'] !== '1') throw new HttpError(403, 'Request blocked.');
  const route = `${method} ${url.pathname}`;
  if (route === 'POST /api/login') { login(req, res, (await body(req, 4096)).password); return json(res, {}); }
  if (route === 'POST /api/logout') { logout(req, res); return json(res, {}); }
  if (!isAuthed(req)) throw new HttpError(401, 'Sign in to continue.');

  const write = Object.hasOwn(writes, route) && writes[route];
  const fn = write || (Object.hasOwn(routes, route) && routes[route]);
  if (!fn) throw new HttpError(404, 'Not found.');
  if (write && READ_ONLY) throw new HttpError(403, 'Drivebay is running in read-only mode.');
  await fn({ req, res, q: (k) => url.searchParams.get(k) });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (res.destroyed) return; // the browser went away
    const { status, message, extra } = describe(e);
    if (res.headersSent) return res.destroy();
    if (!req.complete) {
      // Do not swallow the rest of a large rejected upload.
      res.setHeader('Connection', 'close');
      res.on('finish', () => setTimeout(() => req.destroy(), 1000).unref());
      req.resume();
    }
    json(res, { error: message, ...extra }, status);
  });
});
server.requestTimeout = 0; // large uploads can take hours

server.listen(PORT, () => {
  console.log(`Drivebay is serving ${ROOT} on port ${PORT}${READ_ONLY ? ' (read-only)' : ''} as uid ${process.getuid?.()}`);
  read.pruneThumbs().catch(() => {});
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); server.closeAllConnections(); process.exit(0); });
