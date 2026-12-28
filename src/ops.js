// Everything that changes files. Long work runs as a job the UI can poll and cancel.
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ROOT, TRASH, PARTIAL } from './config.js';
import { HttpError, describe } from './errors.js';
import { exists, freeName, isInside, relOf, resolveEntry, resolveMutable, resolveTarget } from './paths.js';

const id = () => crypto.randomBytes(8).toString('hex');
export const partialIn = (dir) => path.join(dir, PARTIAL + id());

// ---------- jobs ----------
const jobs = new Map();

export function startJob(kind, items, work) {
  const ctl = new AbortController();
  const job = { id: id(), kind, count: items.length, current: '', done: 0, total: 0, state: 'running', errors: [], trashed: [] };
  jobs.set(job.id, { job, ctl });
  (async () => {
    for (const item of items) {
      if (ctl.signal.aborted) break;
      job.current = path.basename(item.path ?? item.id ?? item);
      try { await work(item, job, ctl.signal); }
      catch (e) {
        if (ctl.signal.aborted) break;
        job.errors.push({ name: job.current, message: describe(e).message });
      }
    }
    job.state = ctl.signal.aborted ? 'cancelled' : job.errors.length ? 'failed' : 'done';
    setTimeout(() => jobs.delete(job.id), 10 * 60_000).unref();
  })();
  return job;
}
export const listJobs = () => [...jobs.values()].map((j) => j.job);
export function cancelJob(jobId) {
  const j = jobs.get(jobId);
  if (!j) throw new HttpError(404, 'That task has already finished.');
  j.ctl.abort();
}

// ---------- copy / move primitives ----------
async function measure(abs, signal) {
  signal?.throwIfAborted();
  const st = await fs.lstat(abs);
  if (!st.isDirectory()) return st.size;
  let n = 0;
  for (const name of await fs.readdir(abs)) if (name !== TRASH) n += await measure(path.join(abs, name), signal);
  return n;
}

async function copyTree(src, dst, job, signal) {
  signal.throwIfAborted();
  const st = await fs.lstat(src);
  if (st.isSymbolicLink()) return fs.symlink(await fs.readlink(src), dst);
  if (st.isDirectory()) {
    await fs.mkdir(dst);
    for (const name of await fs.readdir(src)) {
      if (name !== TRASH) await copyTree(path.join(src, name), path.join(dst, name), job, signal);
    }
  } else if (st.isFile()) {
    const count = new Transform({ transform(chunk, _, cb) { job.done += chunk.length; cb(null, chunk); } });
    await pipeline(
      createReadStream(src, { highWaterMark: 1 << 20 }), count,
      createWriteStream(dst, { flags: 'wx' }), { signal },
    );
  } else {
    // Refuse rather than skip, so a move can never drop something silently.
    throw new HttpError(400, `“${path.basename(src)}” is a device or socket and can’t be copied.`);
  }
  await fs.utimes(dst, st.atime, st.mtime);
}

/** Copy under a temporary name, then rename, so a half-finished copy never looks real. */
async function copyInto(src, dst, job, signal) {
  job.total += await measure(src, signal);
  const tmp = partialIn(path.dirname(dst));
  try {
    await copyTree(src, tmp, job, signal);
    await fs.rename(tmp, dst);
  } catch (e) {
    await fs.rm(tmp, { recursive: true, force: true });
    throw e;
  }
}

async function moveInto(src, dst, job, signal) {
  try { await fs.rename(src, dst); }
  catch (e) {
    if (e.code !== 'EXDEV') throw e;
    await copyInto(src, dst, job, signal); // different disk or mount
    await fs.rm(src, { recursive: true });
  }
}

// ---------- trash (one per share, so deleting is normally an instant rename) ----------
const shareOf = (abs) => path.join(ROOT, path.relative(ROOT, abs).split('/')[0]);

async function trash(abs, job, signal) {
  const share = shareOf(abs);
  const slot = `${Date.now()}-${id()}`;
  const dir = path.join(share, TRASH, slot);
  await fs.mkdir(dir, { recursive: true });
  try {
    const name = path.basename(abs);
    await fs.writeFile(path.join(dir, 'info.json'), JSON.stringify({ name, from: relOf(abs), deleted: Date.now() }));
    await fs.mkdir(path.join(dir, 'item'));
    await moveInto(abs, path.join(dir, 'item', name), job, signal);
  } catch (e) {
    // Only tidy up if the original is still where it was.
    if (await exists(abs).catch(() => false)) await fs.rm(dir, { recursive: true, force: true });
    throw e;
  }
  const trashId = `${path.basename(share)}/${slot}`;
  job.trashed.push(trashId);
  return trashId;
}

async function trashSlot(trashId) {
  const [share, slot, extra] = String(trashId).split('/');
  if (extra !== undefined || !share || share === '.' || share === '..' || !/^\d+-[0-9a-f]{16}$/.test(slot ?? '')) {
    throw new HttpError(400, 'Invalid trash item.');
  }
  const dir = path.join(ROOT, share, TRASH, slot);
  if ((await fs.realpath(dir)) !== dir) throw new HttpError(400, 'Invalid trash item.');
  return { dir, share, info: JSON.parse(await fs.readFile(path.join(dir, 'info.json'), 'utf8')) };
}

export async function listTrash() {
  const out = [];
  for (const d of await fs.readdir(ROOT, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const slots = await fs.readdir(path.join(ROOT, d.name, TRASH)).catch(() => []);
    for (const slot of slots) {
      try {
        const { dir, info } = await trashSlot(`${d.name}/${slot}`);
        const st = await fs.lstat(path.join(dir, 'item', path.basename(info.name)));
        out.push({ id: `${d.name}/${slot}`, name: info.name, from: info.from, mtime: info.deleted, type: st.isDirectory() ? 'dir' : 'file', size: st.isDirectory() ? null : st.size });
      } catch { /* incomplete slot: nothing usable to show */ }
    }
  }
  return out;
}

// ---------- user actions ----------
const POLICIES = ['keep', 'replace', 'skip'];

/** Names that already exist at the destination, so the UI can ask once up front. */
export async function conflicts(target, names) {
  const dir = await resolveTarget(target);
  const hit = [];
  for (const name of names) if (await exists(path.join(dir, name))) hit.push(name);
  return hit;
}

export async function transfer(kind, paths, target, policy = 'keep') {
  if (!POLICIES.includes(policy)) throw new HttpError(400, 'Unknown conflict option.');
  const dir = await resolveTarget(target);
  return startJob(kind, paths, async (p, job, signal) => {
    const src = kind === 'move' ? await resolveMutable(p) : await resolveEntry(p);
    if (isInside(src, dir)) throw new HttpError(400, 'A folder can’t be placed inside itself.');
    let dst = path.join(dir, path.basename(src));
    if (dst === src) {
      if (kind === 'move') return;
      dst = await freeName(dir, path.basename(src));
    } else if (await exists(dst)) {
      if (policy === 'skip') return;
      if (policy === 'keep') dst = await freeName(dir, path.basename(src));
      else {
        if (path.dirname(dst) === ROOT || isInside(dst, src)) throw new HttpError(400, 'That would replace the folder this item is in.');
        const old = await trash(dst, job, signal);
        try { await (kind === 'move' ? moveInto : copyInto)(src, dst, job, signal); }
        catch (e) { await restore(old, job, new AbortController().signal); throw e; }
        return;
      }
    }
    await (kind === 'move' ? moveInto : copyInto)(src, dst, job, signal);
  });
}

export const toTrash = (paths) =>
  startJob('trash', paths, async (p, job, signal) => { await trash(await resolveMutable(p), job, signal); });

async function restore(trashId, job, signal) {
  const { dir, share, info } = await trashSlot(trashId);
  const name = path.basename(info.name);
  // Rebuild the parent inside the same share; info.json is never trusted to leave it.
  const parts = path.dirname(info.from).split('/').filter((s) => s && s !== '.' && s !== '..' && s !== TRASH).slice(1);
  let parent = path.join(ROOT, share);
  for (const part of parts) {
    parent = path.join(parent, part);
    await fs.mkdir(parent).catch((e) => { if (e.code !== 'EEXIST') throw e; });
  }
  if (!isInside(path.join(ROOT, share), await fs.realpath(parent))) throw new HttpError(400, 'The original folder is now a link elsewhere.');
  await moveInto(path.join(dir, 'item', name), await freeName(parent, name), job, signal);
  await fs.rm(dir, { recursive: true, force: true });
}

export const restoreAll = (ids) => startJob('restore', ids, restore);
export const purge = (ids) =>
  startJob('purge', ids, async (t) => { await fs.rm((await trashSlot(t)).dir, { recursive: true }); });

export async function makeFolder(target, name) {
  await fs.mkdir(path.join(await resolveTarget(target), name));
}
export async function makeFile(target, name) {
  await (await fs.open(path.join(await resolveTarget(target), name), 'wx')).close();
}
export async function rename(p, name) {
  const src = await resolveMutable(p);
  const dst = path.join(path.dirname(src), name);
  if (dst === src) return;
  if (await exists(dst)) throw new HttpError(409, `“${name}” already exists here.`);
  await fs.rename(src, dst);
}

/** Stream a request body to disk; the file only appears once it is complete. */
export async function upload(req, target, rel, policy) {
  const base = await resolveTarget(target);
  let dir = base;
  for (const part of rel.slice(0, -1)) {
    dir = path.join(dir, part);
    await fs.mkdir(dir).catch((e) => { if (e.code !== 'EEXIST') throw e; });
  }
  if (!isInside(base, await fs.realpath(dir))) throw new HttpError(403, 'That folder is a link to somewhere else.');
  if (!(await fs.stat(dir)).isDirectory()) throw new HttpError(409, 'A file is in the way of that folder.');
  let dst = path.join(dir, rel.at(-1));
  if (policy !== 'replace' && policy !== 'keep' && await exists(dst)) {
    if (policy === 'skip') { req.resume(); return; }
    throw new HttpError(409, `“${rel.at(-1)}” already exists here.`);
  }
  if (policy === 'replace' && (await fs.lstat(dst).catch(() => null))?.isDirectory()) {
    throw new HttpError(409, `A folder named “${rel.at(-1)}” is in the way.`);
  }
  const tmp = partialIn(dir);
  try {
    await pipeline(req, createWriteStream(tmp, { flags: 'wx' }));
    if (await exists(dst)) {
      if (policy === 'replace') await trash(dst, { trashed: [], done: 0, total: 0 }, new AbortController().signal);
      else dst = await freeName(dir, rel.at(-1));
    }
    await fs.rename(tmp, dst);
  } catch (e) {
    await fs.rm(tmp, { force: true });
    if (e.code === 'ERR_STREAM_PREMATURE_CLOSE' || e.code === 'ECONNRESET') throw new HttpError(400, 'The upload was interrupted.');
    throw e;
  }
}
