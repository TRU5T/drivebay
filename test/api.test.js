import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drivebay-'));
const data = path.join(tmp, 'data');
const PORT = 18000 + (process.pid % 2000);
const base = `http://127.0.0.1:${PORT}`;
const at = (...p) => path.join(data, ...p);
let child, cookie;

const call = (method, url, body, headers = {}) => fetch(base + url, {
  method, headers: { 'X-Drivebay': '1', cookie, ...headers },
  body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
});
async function job(url, body) {
  const r = await call('POST', url, body);
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  for (;;) {
    const now = (await (await call('GET', '/api/jobs')).json()).jobs.find((x) => x.id === j.id);
    if (now.state !== 'running') return now;
    await new Promise((ok) => setTimeout(ok, 10));
  }
}

before(async () => {
  fs.mkdirSync(at('A/sub'), { recursive: true });
  fs.mkdirSync(at('B'));
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'outside');
  fs.writeFileSync(at('A/one.txt'), 'hello world');
  fs.writeFileSync(at('A/sub/deep file.txt'), 'deep');
  fs.writeFileSync(at('A/page.html'), '<script>1</script>');
  fs.symlinkSync(tmp, at('A/escape'));
  child = spawn(process.execPath, ['src/server.js'], { env: { ...process.env, DATA_DIR: data, CONFIG_DIR: path.join(tmp, 'config'), PORT, PASSWORD: 'pw' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => child.stdout.once('data', ok));
  const r = await call('POST', '/api/login', { password: 'pw' }, { cookie: '' });
  cookie = r.headers.get('set-cookie').split(';')[0];
});
after(() => { child.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('requires a valid session and the anti-CSRF header', async () => {
  assert.equal((await call('GET', '/api/list?path=/', undefined, { cookie: '' })).status, 401);
  assert.equal((await call('GET', '/api/list?path=/', undefined, { cookie: 'drivebay=9999999999999.x' })).status, 401);
  assert.equal((await call('POST', '/api/login', { password: 'no' })).status, 401);
  assert.equal((await fetch(base + '/api/trash', { method: 'POST', headers: { cookie }, body: '{"paths":["/A/one.txt"]}' })).status, 403);
});

test('never leaves the data folder', async () => {
  for (const p of ['/../secret.txt', '/A/../../secret.txt', '/A/escape/secret.txt']) {
    assert.ok([400, 403].includes((await call('GET', `/api/file?path=${encodeURIComponent(p)}`)).status), p);
  }
  assert.equal((await call('PUT', '/api/upload?path=/A/escape&name=x', 'x')).status, 403);
  assert.equal((await call('PUT', '/api/upload?path=/A&name=escape/x', 'x')).status, 403);
  assert.equal((await call('PUT', '/api/upload?path=/A&name=../../x', 'x')).status, 400);
  assert.ok(!fs.existsSync(path.join(tmp, 'x')));
  assert.equal((await call('POST', '/api/trash/purge', { ids: ['../config/1-0000000000000000'] })).status, 200);
  assert.ok(fs.existsSync(path.join(tmp, 'config/secret')));
});

test('shares themselves cannot be changed', async () => {
  assert.equal((await job('/api/trash', { paths: ['/A'] })).state, 'failed');
  assert.equal((await call('POST', '/api/rename', { path: '/A', name: 'Z' })).status, 403);
  assert.equal((await call('POST', '/api/folder', { path: '/', name: 'Z' })).status, 403);
});

test('lists, searches and serves ranges', async () => {
  const { entries } = await (await call('GET', '/api/list?path=/A')).json();
  assert.equal(entries.find((e) => e.name === 'escape').type, 'blocked');
  const s = await (await call('GET', '/api/search?path=/&q=DEEP')).json();
  assert.deepEqual(s.entries.map((e) => e.path), ['/A/sub/deep file.txt']);
  const r = await call('GET', '/api/file?path=/A/one.txt', undefined, { range: 'bytes=6-' });
  assert.equal(r.status, 206);
  assert.equal(await r.text(), 'world');
  assert.equal((await call('GET', '/api/file?path=/A/one.txt', undefined, { range: 'bytes=99-' })).status, 416);
  assert.match((await call('GET', '/api/file?path=/A/page.html')).headers.get('content-disposition'), /^attachment/);
});

test('storage sections have names that can be changed', async () => {
  const stores = async () => (await (await call('GET', '/api/storage')).json()).stores;
  assert.equal((await stores())[0].label, 'Disk');
  assert.equal((await call('POST', '/api/label', { shares: ['A', 'B'], label: ' Array ' })).status, 200);
  assert.equal((await stores())[0].label, 'Array');
  assert.equal((await call('POST', '/api/label', { shares: ['A'], label: '  ' })).status, 400);
});

test('uploads, with each conflict choice', async () => {
  const up = (body, c = '') => call('PUT', `/api/upload?path=/B&name=${encodeURIComponent('dir/ü 1.txt')}&conflict=${c}`, body);
  assert.equal((await up('v1')).status, 200);
  assert.equal((await up('v2')).status, 409);
  assert.equal((await up('v2', 'keep')).status, 200);
  assert.equal((await up('v3', 'replace')).status, 200);
  assert.equal(fs.readFileSync(at('B/dir/ü 1.txt'), 'utf8'), 'v3');
  assert.equal(fs.readFileSync(at('B/dir/ü 1 (1).txt'), 'utf8'), 'v2');
  assert.deepEqual(fs.readdirSync(at('B/dir')).length, 2);
});

test('an interrupted upload leaves nothing behind', async () => {
  const ctl = new AbortController();
  const body = new ReadableStream({ async pull(c) { if (ctl.signal.aborted) return c.close(); c.enqueue(new Uint8Array(1000)); await new Promise((r) => setTimeout(r, 20)); } });
  const p = fetch(`${base}/api/upload?path=/B&name=partial.bin`, { method: 'PUT', duplex: 'half', body, signal: ctl.signal, headers: { 'X-Drivebay': '1', cookie } });
  setTimeout(() => ctl.abort(), 150);
  await assert.rejects(p);
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(!fs.readdirSync(at('B')).some((n) => n.includes('partial')));
});

test('copies, moves and refuses unsafe targets', async () => {
  assert.equal((await job('/api/copy', { paths: ['/A/sub'], target: '/B' })).state, 'done');
  assert.equal(fs.readFileSync(at('B/sub/deep file.txt'), 'utf8'), 'deep');
  assert.equal((await job('/api/copy', { paths: ['/A/one.txt'], target: '/A', conflict: 'replace' })).state, 'done');
  assert.ok(fs.existsSync(at('A/one (1).txt')));
  assert.equal((await job('/api/move', { paths: ['/A/sub'], target: '/A/sub' })).state, 'failed');
  fs.mkdirSync(at('B/x/x'), { recursive: true });
  assert.equal((await job('/api/move', { paths: ['/B/x/x'], target: '/B', conflict: 'replace' })).state, 'failed');
  assert.ok(fs.existsSync(at('B/x/x')));
  assert.equal((await job('/api/move', { paths: ['/A/one (1).txt'], target: '/B' })).state, 'done');
  assert.ok(!fs.existsSync(at('A/one (1).txt')) && fs.existsSync(at('B/one (1).txt')));
});

test('trash, restore and purge', async () => {
  const j = await job('/api/trash', { paths: ['/A/sub'] });
  assert.ok(!fs.existsSync(at('A/sub')));
  const { entries } = await (await call('GET', '/api/list?path=/A')).json();
  assert.ok(!entries.some((e) => e.name.startsWith('.drivebay')));
  assert.equal((await job('/api/trash/restore', { ids: j.trashed })).state, 'done');
  assert.equal(fs.readFileSync(at('A/sub/deep file.txt'), 'utf8'), 'deep');
  const again = await job('/api/trash', { paths: ['/A/sub/deep file.txt'] });
  assert.equal((await job('/api/trash/purge', { ids: again.trashed })).state, 'done');
  assert.ok(!(await (await call('GET', '/api/trash')).json()).entries.some((e) => again.trashed.includes(e.id)));
});

test('text edits detect outside changes', async () => {
  const { mtime } = await (await call('GET', '/api/text?path=/A/one.txt')).json();
  assert.equal((await call('PUT', '/api/text', { path: '/A/one.txt', text: 'new', mtime })).status, 200);
  assert.equal((await call('PUT', '/api/text', { path: '/A/one.txt', text: 'stale', mtime })).status, 409);
  assert.equal(fs.readFileSync(at('A/one.txt'), 'utf8'), 'new');
});

test('zips a selection once per ticket', async () => {
  const { id } = await (await call('POST', '/api/zip', { paths: ['/B'] })).json();
  const buf = Buffer.from(await (await call('GET', `/api/zip?id=${id}`)).arrayBuffer());
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  assert.ok(buf.includes('B/sub/deep file.txt') && !buf.includes('.drivebay-trash'));
  assert.equal((await call('GET', `/api/zip?id=${id}`)).status, 404);
});
