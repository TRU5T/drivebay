import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const env = process.env;
const flag = (v) => /^(1|true|yes|on)$/i.test(v ?? '');

export const ROOT = fs.realpathSync(env.DATA_DIR || '/data');
export const CONFIG_DIR = path.resolve(env.CONFIG_DIR || '/config');
export const PORT = Number(env.PORT || 8080);
export const READ_ONLY = flag(env.READ_ONLY);
export const TRASH = '.drivebay-trash';
export const PARTIAL = '.drivebay-partial-';

fs.mkdirSync(CONFIG_DIR, { recursive: true });

// Started as root (the container default): hand /config to PUID:PGID, then
// give up root for good before any request is served.
if (process.getuid?.() === 0) {
  const uid = Number(env.PUID || 99);
  const gid = Number(env.PGID || 100);
  if (!Number.isInteger(uid) || !Number.isInteger(gid)) throw new Error('PUID and PGID must be numbers');
  for (const f of ['', 'secret', 'password', 'thumbs']) {
    try { fs.lchownSync(path.join(CONFIG_DIR, f), uid, gid); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  process.setgroups([gid]);
  process.setgid(gid);
  process.setuid(uid);
}
process.umask(parseInt(env.UMASK || '022', 8));

function persisted(name, make) {
  const file = path.join(CONFIG_DIR, name);
  try {
    const v = fs.readFileSync(file, 'utf8').trim();
    if (v) return { value: v, created: false };
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const value = make();
  fs.writeFileSync(file, value + '\n', { mode: 0o600 });
  return { value, created: true };
}

export const SECRET = persisted('secret', () => crypto.randomBytes(32).toString('hex')).value;

function password() {
  if (env.PASSWORD) return env.PASSWORD;
  const p = persisted('password', () => crypto.randomBytes(12).toString('base64url'));
  console.log(p.created
    ? `No PASSWORD set. Generated one for you: ${p.value}`
    : `No PASSWORD set. Using the generated one saved in ${path.join(CONFIG_DIR, 'password')}`);
  return p.value;
}
export const PASSWORD = password();
