import crypto from 'node:crypto';
import { PASSWORD, SECRET } from './config.js';
import { HttpError } from './errors.js';

const DAYS = 30;
const WINDOW = 15 * 60_000;
const MAX_FAILS = 10;
const sha = (s) => crypto.createHash('sha256').update(s).digest();
// The password is part of the key, so changing it signs everyone out.
const key = crypto.createHmac('sha256', SECRET).update(PASSWORD).digest();
const sign = (v) => crypto.createHmac('sha256', key).update(v).digest('base64url');
const fails = new Map();

export function login(req, res, password) {
  const ip = req.socket.remoteAddress;
  const now = Date.now();
  for (const [k, f] of fails) if (now > f.until) fails.delete(k);
  const f = fails.get(ip) ?? { n: 0, until: now + WINDOW };
  if (f.n >= MAX_FAILS) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
  if (typeof password !== 'string' || !crypto.timingSafeEqual(sha(password), sha(PASSWORD))) {
    f.n++; f.until = now + WINDOW;
    fails.set(ip, f);
    throw new HttpError(401, 'That password isn’t right.');
  }
  fails.delete(ip);
  const exp = String(now + DAYS * 86400_000);
  setCookie(req, res, `${exp}.${sign(exp)}`, DAYS * 86400);
}

export const logout = (req, res) => setCookie(req, res, '', 0);

function setCookie(req, res, value, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `drivebay=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`);
}

export function isAuthed(req) {
  const token = /(?:^|;\s*)drivebay=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
  if (!token) return false;
  const [exp, mac = ''] = token.split('.');
  const want = sign(exp);
  return mac.length === want.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want)) && Number(exp) > Date.now();
}
