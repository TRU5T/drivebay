import fs from 'node:fs/promises';
import path from 'node:path';
import { ROOT, TRASH } from './config.js';
import { HttpError } from './errors.js';

/** Split a client path into safe segments. */
export function segments(p) {
  if (typeof p !== 'string' || p.includes('\0')) throw new HttpError(400, 'Invalid path.');
  const segs = p.split('/').filter(Boolean);
  if (segs.some((s) => s === '.' || s === '..' || s === TRASH)) throw new HttpError(400, 'Invalid path.');
  return segs;
}

export function checkName(name) {
  if (typeof name !== 'string' || !name.trim() || /[/\0]/.test(name) || name === '.' || name === '..' || name === TRASH) {
    throw new HttpError(400, 'That name can’t be used. Names can’t be empty or contain a slash.');
  }
  if (Buffer.byteLength(name) > 255) throw new HttpError(400, 'That name is too long.');
  return name;
}

export const isInside = (parent, child) => child === parent || child.startsWith(parent === '/' ? '/' : parent + '/');
export const relOf = (abs) => '/' + path.relative(ROOT, abs);

function guard(real) {
  if (!isInside(ROOT, real) || path.relative(ROOT, real).split('/').includes(TRASH)) {
    throw new HttpError(403, 'This link points outside your shares, so it can’t be opened.');
  }
  return real;
}

/** Real location of an existing path, following links but never leaving ROOT. */
export async function resolve(p) {
  return guard(await fs.realpath(path.join(ROOT, ...segments(p))));
}

/** Location of the entry itself (a link is not followed), for rename/move/delete. */
export async function resolveEntry(p) {
  const segs = segments(p);
  if (!segs.length) throw new HttpError(400, 'Choose something inside a share.');
  const abs = path.join(await resolve(segs.slice(0, -1).join('/')), segs.at(-1));
  await fs.lstat(abs);
  return abs;
}

/** Entry that may be renamed, moved or deleted: shares themselves are off limits. */
export async function resolveMutable(p) {
  const abs = await resolveEntry(p);
  if (path.dirname(abs) === ROOT) throw new HttpError(403, 'Shares can’t be changed here. Manage them in Unraid.');
  return abs;
}

/** Folder that may receive files. */
export async function resolveTarget(p) {
  const abs = await resolve(p);
  if (abs === ROOT) throw new HttpError(403, 'Open a share first. Files can’t be added at the top level.');
  if (!(await fs.stat(abs)).isDirectory()) throw new HttpError(400, 'That path is not a folder.');
  return abs;
}

export async function exists(abs) {
  try { await fs.lstat(abs); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; }
}

/** "photo.jpg" -> "photo (1).jpg" until the name is free. */
export async function freeName(dir, name) {
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  let candidate = name;
  for (let i = 1; await exists(path.join(dir, candidate)); i++) candidate = `${stem} (${i})${ext}`;
  return path.join(dir, candidate);
}
