// Everything that only looks at files.
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';
import sharp from 'sharp';
import { CONFIG_DIR, PARTIAL, ROOT, TRASH } from './config.js';
import { HttpError } from './errors.js';
import { partialIn } from './ops.js';
import { isInside, resolve, resolveEntry } from './paths.js';

const hidden = (name) => name === TRASH || name.startsWith(PARTIAL);
const join = (dir, name) => (dir === '/' ? '' : dir) + '/' + name;

async function entry(abs, rel, dirent) {
  const e = { name: dirent.name, path: join(rel, dirent.name), type: 'file', size: null, mtime: null, link: dirent.isSymbolicLink() };
  try {
    if (e.link && !isInside(ROOT, await fs.realpath(abs))) return { ...e, type: 'blocked' };
    const st = await fs.stat(abs);
    e.type = st.isDirectory() ? 'dir' : st.isFile() ? 'file' : 'blocked';
    e.mtime = st.mtimeMs;
    if (e.type === 'file') e.size = st.size;
  } catch { e.type = 'blocked'; }
  return e;
}

export async function list(rel) {
  const abs = await resolve(rel);
  const items = (await fs.readdir(abs, { withFileTypes: true })).filter((d) => !hidden(d.name));
  const out = await Promise.all(items.map((d) => entry(path.join(abs, d.name), rel, d)));
  return abs === ROOT ? out.filter((e) => e.type === 'dir') : out;
}

// Section names are remembered per share, so they survive changes in disk size.
const LABELS = path.join(CONFIG_DIR, 'labels.json');
async function loadLabels() {
  try { return new Map(JSON.parse(await fs.readFile(LABELS, 'utf8'))); }
  catch (e) { if (e.code !== 'ENOENT') console.error('Ignoring unreadable labels.json:', e.message); return new Map(); }
}
export async function setLabel(shares, label) {
  const name = typeof label === 'string' ? label.trim() : '';
  if (!name || name.length > 40) throw new HttpError(400, 'Use a name between 1 and 40 characters.');
  const known = new Set((await list('/')).map((s) => s.name));
  const labels = await loadLabels();
  for (const s of shares) if (known.has(s)) labels.set(s, name);
  await fs.writeFile(LABELS + '.tmp', JSON.stringify([...labels]));
  await fs.rename(LABELS + '.tmp', LABELS);
}

/** Shares grouped by the storage they sit on, so shared free space is shown once. */
export async function storage() {
  const pools = [];
  for (const s of await list('/')) {
    const st = await fs.statfs(path.join(ROOT, s.name)).catch(() => null);
    const total = st ? st.blocks * st.bsize : 0;
    const free = st ? st.bavail * st.bsize : 0;
    // Free space drifts between two reads on a busy server, so allow a little slack.
    const same = pools.find((p) => p.total === total && Math.abs(p.free - free) <= total / 1000);
    if (same) same.shares.push(s.name); else pools.push({ total, free, shares: [s.name] });
  }
  const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
  for (const p of pools) p.shares.sort(byName);
  pools.sort((a, b) => b.shares.length - a.shares.length || b.total - a.total || byName(a.shares[0], b.shares[0]));
  const labels = await loadLabels();
  pools.forEach((p, i) => {
    const named = p.shares.find((s) => labels.has(s));
    p.label = named ? labels.get(named) : pools.length > 1 ? `Storage ${i + 1}` : 'Shares';
  });
  return pools;
}

export async function search(rel, query, signal, limit = 500, ms = 30_000) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { entries: [], truncated: false };
  const stop = Date.now() + ms;
  const entries = [];
  const queue = [[await resolve(rel), rel]];
  while (queue.length) {
    if (signal.aborted || entries.length >= limit || Date.now() > stop) return { entries, truncated: true };
    const [abs, dir] = queue.shift();
    const items = await fs.readdir(abs, { withFileTypes: true }).catch(() => []);
    for (const d of items) {
      if (hidden(d.name)) continue;
      const full = path.join(abs, d.name);
      const lower = d.name.toLowerCase();
      if (entries.length < limit && words.every((w) => lower.includes(w))) entries.push(await entry(full, dir, d));
      if (d.isDirectory()) queue.push([full, join(dir, d.name)]);
    }
  }
  return { entries, truncated: false };
}

/** Walk real files under a path. Links are not followed. */
async function* walk(abs, rel, signal) {
  signal?.throwIfAborted();
  const st = await fs.lstat(abs);
  if (st.isFile()) yield { abs, rel, st };
  else if (st.isDirectory()) {
    yield { abs, rel, st };
    for (const name of await fs.readdir(abs)) if (!hidden(name)) yield* walk(path.join(abs, name), `${rel}/${name}`, signal);
  }
}

export async function size(paths, signal) {
  const r = { bytes: 0, files: 0, folders: 0 };
  for (const p of paths) {
    for await (const f of walk(await resolveEntry(p), '', signal)) {
      if (f.st.isDirectory()) { if (f.rel) r.folders++; } else { r.files++; r.bytes += f.st.size; }
    }
  }
  return r;
}

export async function zip(res, paths, signal) {
  const z = new yazl.ZipFile();
  const finished = new Promise((ok, fail) => { z.on('error', fail); pipeline(z.outputStream, res).then(ok, fail); });
  finished.catch(() => {});
  const used = new Set();
  for (const p of paths) {
    const abs = await resolve(p);
    let base = path.basename(abs);
    for (let i = 1; used.has(base); i++) base = `${path.basename(abs)} (${i})`;
    used.add(base);
    for await (const f of walk(abs, base, signal)) {
      if (f.st.isDirectory()) z.addEmptyDirectory(f.rel, { mtime: f.st.mtime });
      // Stored, not deflated: NAS content is mostly media that will not shrink.
      else z.addFile(f.abs, f.rel, { compress: false, mtime: f.st.mtime });
    }
  }
  z.end();
  await finished;
}

const TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon', svg: 'image/svg+xml',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac',
  pdf: 'application/pdf',
};

export async function sendFile(req, res, rel, download) {
  const abs = await resolve(rel);
  const st = await fs.stat(abs);
  if (!st.isFile()) throw new HttpError(400, 'Only files can be opened.');
  const type = TYPES[path.extname(abs).slice(1).toLowerCase()];
  const etag = `"${st.size.toString(36)}-${Math.trunc(st.mtimeMs).toString(36)}"`;
  // Only known media is shown inline; HTML and the rest always download, so a
  // file on the NAS can never run script with access to this app.
  const inline = type && !download;
  const headers = {
    'Content-Type': type ?? 'application/octet-stream',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeRFC5987(path.basename(rel))}`,
    'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-cache', ETag: etag,
  };
  if (type !== 'application/pdf') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();

  let start = 0, end = st.size - 1, status = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2]) && (!req.headers['if-range'] || req.headers['if-range'] === etag)) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
    else start = Math.max(0, st.size - Number(range[2]));
    if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
  }
  headers['Content-Length'] = end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || !st.size) return res.end();
  await pipeline(createReadStream(abs, { start, end, highWaterMark: 1 << 18 }), res);
}
export const encodeRFC5987 = (s) => encodeURIComponent(s).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// ---------- text ----------
const TEXT_MAX = 2 * 1024 * 1024;

export async function readText(rel) {
  const abs = await resolve(rel);
  const st = await fs.stat(abs);
  if (!st.isFile()) throw new HttpError(400, 'Only files can be opened.');
  if (st.size > TEXT_MAX) throw new HttpError(413, 'This file is too large to open as text (the limit is 2 MB). Download it instead.');
  const buf = await fs.readFile(abs);
  try {
    if (buf.includes(0)) throw 0;
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf), mtime: st.mtimeMs };
  } catch { throw new HttpError(415, 'There’s no preview for this kind of file.'); }
}

export async function writeText(rel, text, mtime) {
  if (typeof text !== 'string') throw new HttpError(400, 'Nothing to save.');
  const abs = await resolve(rel);
  const st = await fs.stat(abs);
  if (!st.isFile()) throw new HttpError(400, 'Only files can be saved.');
  if (st.mtimeMs !== mtime) throw new HttpError(409, 'This file changed on the NAS after you opened it. Copy your edits, then reopen it.');
  await fs.access(abs, fs.constants.W_OK);
  const tmp = partialIn(path.dirname(abs));
  try {
    await fs.writeFile(tmp, text, { flag: 'wx' });
    await fs.chmod(tmp, st.mode & 0o777);
    await fs.rename(tmp, abs);
  } catch (e) { await fs.rm(tmp, { force: true }); throw e; }
  return { mtime: (await fs.stat(abs)).mtimeMs };
}

// ---------- thumbnails ----------
const THUMBS = path.join(CONFIG_DIR, 'thumbs');
sharp.cache(false);
sharp.concurrency(1);
let running = 0;
const waiting = [];
async function slot(fn) {
  if (running >= 3) await new Promise((r) => waiting.push(r)); else running++;
  try { return await fn(); } finally { const next = waiting.shift(); if (next) next(); else running--; }
}

export async function thumb(req, res, rel) {
  const abs = await resolve(rel);
  const st = await fs.stat(abs);
  const key = crypto.createHash('sha256').update(`${abs}\0${st.mtimeMs}\0${st.size}`).digest('hex').slice(0, 40);
  const file = path.join(THUMBS, key + '.webp');
  let buf = await fs.readFile(file).catch(() => null);
  if (!buf) {
    buf = await slot(() => sharp(abs).rotate().resize(360, 360, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer())
      .catch(() => { throw new HttpError(415, 'No thumbnail for this file.'); });
    await fs.mkdir(THUMBS, { recursive: true });
    await fs.writeFile(file, buf).catch(() => {});
  }
  res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=604800' }).end(buf);
}

/** Drop thumbnails that are over 30 days old; they are rebuilt on demand. */
export async function pruneThumbs() {
  for (const f of await fs.readdir(THUMBS).catch(() => [])) {
    const p = path.join(THUMBS, f);
    const st = await fs.stat(p).catch(() => null);
    if (st && Date.now() - st.mtimeMs > 30 * 86400_000) await fs.rm(p, { force: true });
  }
}
