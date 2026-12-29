// ---------- small helpers ----------
const ICONS = {
  dir: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
  image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 17l5-5 4 4 3-3 6 5M15.5 8.5h.01',
  video: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 9l5 3-5 3z',
  audio: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  text: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  blocked: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6l12 12',
  bay: 'M4 8h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM7 12h7M18 12h.01',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  up: 'M12 16V4M7 9l5-5 5 5M4 20h16', down: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  plus: 'M12 5v14M5 12h14', check: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 12l3 3 5-6', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', move: 'M4 12h15M13 6l6 6-6 6', edit: 'M4 20h4L19 9l-4-4L4 16z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01', more: 'M5 12h.01M12 12h.01M19 12h.01',
  rows: 'M4 6h16M4 12h16M4 18h16', tiles: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  close: 'M6 6l12 12M18 6L6 18', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', out: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4',
  back: 'M9 14l-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3', reload: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
};
function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `i ${cls}`); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path');
  p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.startsWith('aria')) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
const btn = (ico, label, onclick, { cls = '', only = false, ...rest } = {}) =>
  h('button', { type: 'button', className: `btn ${only ? 'icon' : 'lbl'} ${cls}`, onclick, title: only ? label : null, 'aria-label': only ? label : null, ...rest }, ico && icon(ico), !only && label);

const many = (n, one) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;
function bytes(n) {
  if (n == null) return '';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return `${i && n < 100 ? n.toFixed(1) : Math.round(n)} ${u[i]}`;
}
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const when = (ms) => (ms ? dateFmt.format(ms) : '');
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const parentOf = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
const enc = encodeURIComponent;
const fileUrl = (p, download) => `/api/file?path=${enc(p)}${download ? '&download=1' : ''}`;
const EXT = {
  image: /\.(jpe?g|png|gif|webp|avif|bmp|ico|svg)$/i, video: /\.(mp4|m4v|webm|mov|mkv)$/i,
  audio: /\.(mp3|m4a|flac|wav|ogg|opus|aac)$/i, pdf: /\.pdf$/i,
  text: /\.(txt|md|log|json|ya?ml|xml|csv|ini|conf|cfg|env|sh|py|js|ts|css|html?|nfo|srt|sql|toml|go|rs|c|h|cpp|java|php|plg)$/i,
};
const kindOf = (e) => (e.type !== 'file' ? e.type : Object.keys(EXT).find((k) => EXT[k].test(e.name)) ?? 'file');
const hasThumb = (e) => e.type === 'file' && /\.(jpe?g|png|gif|webp|avif|svg|tiff?)$/i.test(e.name);

async function api(method, url, data, signal) {
  let res;
  try {
    res = await fetch(url, { method, signal, headers: { 'X-Drivebay': '1' }, body: data === undefined ? undefined : JSON.stringify(data) });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Can’t reach Drivebay. Check that the container is running.');
  }
  const out = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/login') { showLogin(); throw Object.assign(new Error('Sign in to continue.'), { quiet: true }); }
  if (!res.ok) throw new Error(out.error ?? 'Something went wrong.');
  return out;
}

// ---------- state ----------
const S = {
  mode: 'files', path: '/', query: '', entries: [], truncated: false, error: '', loading: false,
  picked: new Set(), selecting: false, anchor: null, clip: null, stores: [], shares: [], readOnly: false,
  view: localStorage.view === 'grid' ? 'grid' : 'list', sort: localStorage.sort || 'name', desc: localStorage.desc === '1',
};
let ui = {};
let loadCtl;
const keyOf = (e) => e.id ?? e.path;
const pickedEntries = () => S.entries.filter((e) => S.picked.has(keyOf(e)));
// Phones get a shorter toolbar, and checkboxes only after pressing Select.
const phone = matchMedia('(max-width: 760px)');
const choosing = () => !phone.matches || S.selecting;
const atHome = () => S.mode === 'files' && S.path === '/';
const doneSelecting = () => { S.selecting = false; S.picked.clear(); paint(); };
const canWrite = () => !S.readOnly && S.mode === 'files' && S.path !== '/';
// Search results may include shares themselves, which cannot be changed.
const mutable = (list) => !S.readOnly && list.length > 0 && list.every((e) => parentOf(e.path) !== '/');

function sortEntries() {
  const dir = S.desc ? -1 : 1;
  S.entries.sort((a, b) =>
    (b.type === 'dir') - (a.type === 'dir')
    || (S.sort === 'name' ? 0 : ((a[S.sort] ?? 0) - (b[S.sort] ?? 0)) * dir)
    || collator.compare(a.name, b.name) * (S.sort === 'name' ? dir : 1));
}

// ---------- navigation: the address bar holds the location ----------
const pathHash = (p) => '#' + p.split('/').map(enc).join('/');
const go = (p) => { fromTop = true; if (location.hash === pathHash(p)) load(); else location.hash = pathHash(p); };
function readHash() {
  const raw = location.hash.slice(1) || '/';
  S.query = '';
  if (raw === 'trash') { S.mode = 'trash'; return; }
  const [p, q] = raw.split('?q=');
  try { S.path = decodeURIComponent(p) || '/'; S.query = q ? decodeURIComponent(q) : ''; } catch { S.path = '/'; }
  S.mode = S.query ? 'search' : 'files';
}
// Folders already visited, so going back is instant and lands where you were.
const visited = new Map();
let here = '', fromTop = false;
function remember() {
  if (S.loading || S.error) return;
  visited.delete(here);
  visited.set(here, { entries: S.entries, truncated: S.truncated, top: ui.list.scrollTop });
  if (visited.size > 40) visited.delete(visited.keys().next().value);
}
function navigate() {
  remember();
  readHash();
  here = location.hash;
  const known = visited.get(here), top = fromTop ? 0 : known?.top ?? 0;
  fromTop = false;
  if (!known) return load();
  Object.assign(S, { entries: known.entries, truncated: known.truncated, anchor: null, error: '', loading: false });
  S.picked.clear(); S.selecting = false; sortEntries(); waiting(false); render();
  ui.list.scrollTop = top;
  load({ keep: true }); // quietly pick up anything that changed
}
/** While the next folder is fetched the current one stays up, but can't be used. */
function waiting(on) { ui.list.inert = on; ui.wait.hidden = !on; }

async function load({ keep = false } = {}) {
  loadCtl?.abort();
  const ctl = loadCtl = new AbortController();
  if (!keep) { S.picked.clear(); S.selecting = false; S.anchor = null; S.loading = true; S.error = ''; waiting(true); render(); }
  const url = S.mode === 'trash' ? '/api/trash' : S.mode === 'search' ? `/api/search?path=${enc(S.path)}&q=${enc(S.query)}` : `/api/list?path=${enc(S.path)}`;
  try {
    const r = await api('GET', url, undefined, ctl.signal);
    if (ctl !== loadCtl) return;
    const old = keep && !S.loading && !S.error && S.entries;
    S.entries = r.entries; S.truncated = !!r.truncated; S.error = '';
    sortEntries();
    // Nothing new to draw. Keep the old objects: the rows on screen refer to them.
    if (old && JSON.stringify(old) === JSON.stringify(S.entries)) { S.entries = old; return; }
    const alive = new Set(S.entries.map(keyOf));
    for (const k of S.picked) if (!alive.has(k)) S.picked.delete(k);
  } catch (e) {
    if (ctl !== loadCtl || e.name === 'AbortError' || e.quiet) return;
    S.entries = []; S.error = e.message;
  }
  S.loading = false;
  waiting(false);
  if (!keep) ui.list.scrollTop = 0;
  render();
}
async function loadStorage() {
  try { const r = await api('GET', '/api/storage'); S.stores = r.stores; S.shares = r.shares; S.readOnly = r.readOnly; renderRail(); renderTools(); if (atHome() && !S.loading) renderList(); }
  catch (e) { fail(e); }
}
const refresh = () => { visited.clear(); load({ keep: true }); loadStorage(); };

// ---------- frame ----------
function showLogin() {
  if (document.querySelector('.login')) return;
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  loadCtl?.abort(); ui = {}; visited.clear(); S.entries = [];
  const err = h('p', { className: 'error', role: 'alert' });
  const pw = h('input', { className: 'field', type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  document.body.replaceChildren(h('main', { className: 'login' }, h('form', {
    onsubmit: async (ev) => {
      ev.preventDefault(); err.textContent = '';
      try { await api('POST', '/api/login', { password: pw.value }); start(); }
      catch (e) { err.textContent = e.message; pw.select(); }
    },
  }, h('img', { src: '/icon.svg', alt: '' }), h('h1', {}, 'Sign in to Drivebay'), h('label', {}, 'Password', pw), err, h('button', { className: 'btn main' }, 'Sign in'))));
  pw.focus();
}

function start() {
  readHash(); here = location.hash;
  ui.rail = h('nav', { className: 'rail', 'aria-label': 'Shares' });
  ui.crumbs = h('div', { className: 'crumbs' });
  ui.search = h('input', { className: 'field', type: 'search', placeholder: 'Search this folder', 'aria-label': 'Search this folder and everything in it' });
  ui.tools = h('div', { className: 'tools' });
  ui.list = h('div', { className: 'list', tabIndex: -1 });
  ui.wait = h('div', { className: 'wait', hidden: true, role: 'progressbar', 'aria-label': 'Opening folder' });
  ui.drop = h('div', { className: 'drop', hidden: true }, 'Drop to upload here');
  ui.dock = h('div', { className: 'dock', role: 'status' });
  ui.files = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => pickUpload(ui.files) });
  ui.folder = h('input', { type: 'file', webkitdirectory: true, hidden: true, onchange: () => pickUpload(ui.folder) });
  ui.bar = h('div', { className: 'actbar', hidden: true });
  ui.top = h('div', { className: 'top' },
      btn('rows', 'Show shares', (e) => { e.stopPropagation(); ui.rail.classList.add('open'); }, { only: true, cls: 'menu-btn' }),
    ui.crumbs,
    btn('search', 'Search', () => { if (ui.top.classList.toggle('finding')) ui.search.focus(); }, { only: true, cls: 'find-btn' }),
    h('form', { className: 'search', role: 'search', onsubmit: (e) => {
      e.preventDefault(); ui.search.blur();
      const q = ui.search.value.trim();
      location.hash = pathHash(S.path) + (q ? '?q=' + enc(q) : '');
    } }, icon('search'), ui.search));
  const main = h('main', { className: 'pane' }, ui.top, ui.tools, ui.wait, ui.list, ui.bar, ui.drop);
  // Covers the page while the sidebar is open, so a tap beside it only closes it.
  const scrim = h('div', { className: 'scrim', onclick: () => ui.rail.classList.remove('open') });
  bindDrop(main);
  document.body.replaceChildren(h('div', { className: 'app' }, ui.rail, scrim, main), ui.dock, ui.files, ui.folder);
  load(); loadStorage(); pollJobs();
}

/** Phones photograph the page for the swipe-back animation as it changes, so the
    sidebar has to be fully gone, and painted that way, before moving on. */
function closeRail(then) {
  if (!ui.rail.classList.contains('open')) return then();
  ui.rail.classList.remove('open');
  requestAnimationFrame(() => requestAnimationFrame(then));
}
function storage() {
  return S.stores.length > 0 && h('section', { className: 'stores' }, h('h2', {}, 'Storage'), S.stores.map((p) => {
    const used = p.total ? 1 - p.free / p.total : 0;
    const fill = h('i', { className: used > .92 ? 'full' : '' });
    fill.style.width = `${used * 100}%`;
    return h('div', { className: 'store' },
      h('button', { type: 'button', className: 'store-name', title: `Rename ${p.label}`, onclick: () => labelStore(p) }, h('span', {}, p.label), icon('edit')),
      p.total > 0 && [h('div', { className: 'bar' }, fill), h('p', {}, `${bytes(p.free)} free of ${bytes(p.total)}`)]);
  }));
}
const storedOn = (name) => (S.stores.length > 1 && S.shares.find((s) => s.name === name)?.on.map((i) => S.stores[i].label).join(' + ')) || '';
function renderRail() {
  if (!ui.rail) return;
  const current = S.mode === 'trash' ? null : S.path.split('/')[1];
  const bay = (ico, label, on, click) => h('button', { type: 'button', className: 'bay', title: label, 'aria-current': on ? 'page' : null, onclick: () => closeRail(click) }, icon(ico), h('span', {}, label));
  ui.rail.replaceChildren(...[
    h('div', { className: 'brand' }, h('img', { src: '/icon.svg', alt: '' }), 'Drivebay'),
    storage(),
    h('section', { className: 'shares' }, h('h2', {}, 'Shares'), S.shares.map((s) => {
      const el = bay('bay', s.name, s.name === current, () => go('/' + s.name));
      if (storedOn(s.name)) el.append(h('small', {}, storedOn(s.name)));
      return el;
    })),
    h('div', { className: 'end' },
      bay('trash', 'Trash', S.mode === 'trash', () => { location.hash = 'trash'; }),
      bay('out', 'Sign out', false, async () => { await api('POST', '/api/logout').catch(() => {}); showLogin(); })),
  ].filter(Boolean));
}

function render() {
  if (!ui.list) return;
  renderRail(); renderCrumbs(); renderTools(); renderList();
  const name = S.mode === 'trash' ? 'Trash' : S.path.split('/').at(-1) || 'All shares';
  document.title = `${name} - Drivebay`;
  if (document.activeElement !== ui.search) ui.search.value = S.query;
  ui.top.classList.toggle('finding', S.mode === 'search');
  ui.top.classList.toggle('no-search', S.mode === 'trash');
  ui.search.placeholder = S.path === '/' ? 'Search all shares' : 'Search this folder';
}

function renderCrumbs() {
  if (S.mode === 'trash') return ui.crumbs.replaceChildren(h('button', { type: 'button' }, 'Trash'));
  const segs = S.path.split('/').filter(Boolean);
  const out = [h('button', { type: 'button', onclick: () => go('/') }, 'All shares')];
  segs.forEach((s, i) => out.push(h('span', { className: 'sep' }, '/'), h('button', { type: 'button', onclick: () => go('/' + segs.slice(0, i + 1).join('/')) }, s)));
  ui.crumbs.replaceChildren(...out);
  ui.crumbs.scrollLeft = 1e6;
  ui.crumbs.classList.toggle('long', ui.crumbs.scrollLeft > 0);
}

const trashActions = (sel) => (S.readOnly ? [] : [
  { icon: 'back', label: 'Restore', run: () => run('/api/trash/restore', { ids: sel.map(keyOf) }) },
  { icon: 'trash', label: 'Delete forever', cls: 'danger', run: () => purge(sel) }]);
const actsOn = (sel) => (S.mode === 'trash' ? trashActions(sel) : actionsFor(sel));

function renderTools() {
  if (!ui.tools) return;
  const sel = pickedEntries(), n = sel.length, small = phone.matches, out = [];
  const count = (text) => h('span', { className: 'count' }, text), gap = h('span', { className: 'gap' });
  const select = small && S.entries.length > 0 && !atHome() && btn('check', 'Select', () => { S.selecting = true; paint(); });
  ui.list.classList.toggle('choosing', choosing());
  // On a phone the actions for a selection sit along the bottom, all in reach.
  ui.bar.hidden = !(small && S.selecting && n);
  ui.bar.replaceChildren(...(ui.bar.hidden ? [] : actsOn(sel).map((a) => h('button', { type: 'button', className: a.cls ?? '', onclick: () => { if (a.label !== 'Details') doneSelecting(); a.run(); } }, icon(a.icon), h('span', {}, a.short ?? a.label)))));
  if (small && S.selecting) {
    const all = n === S.entries.length;
    return ui.tools.replaceChildren(count(n ? `${n} selected` : 'Tap items to select'), gap,
      btn(null, all ? 'Select none' : 'Select all', () => { S.picked = new Set(all ? [] : S.entries.map(keyOf)); paint(); }), btn(null, 'Done', doneSelecting));
  }
  if (n && !small) out.push(count(`${n} selected`), actsOn(sel).map((a) => btn(a.icon, a.label, a.run, { cls: a.cls })),
    btn('close', 'Clear selection', () => { S.picked.clear(); paint(); }, { only: true }));
  else if (S.mode === 'trash') {
    if (!S.readOnly && S.entries.length) out.push(btn('trash', 'Empty trash', () => purge(S.entries), { cls: 'danger' }));
    out.push(select);
  } else if (S.clip && !S.readOnly) {
    const what = `${S.clip.kind === 'move' ? 'Move' : 'Copy'} ${many(S.clip.paths.length, 'item')}`;
    out.push(canWrite() ? btn(null, `${what} here`, paste, { cls: 'main' }) : count(`${what}: open a folder`),
      btn(null, 'Cancel', () => { S.clip = null; paint(); }));
  } else if (S.mode === 'search') {
    if (!S.loading && !S.error) out.push(count(many(S.entries.length, 'result')));
    out.push(btn(small ? null : 'close', small ? 'Clear' : 'Clear search', () => go(S.path)), select);
  } else if (atHome()) out.push(S.entries.length > 0 && count(many(S.entries.length, 'share')));
  else {
    const make = canWrite() ? [
      { icon: 'up', label: 'Upload files', run: () => ui.files.click() }, { icon: 'dir', label: 'Upload folder', run: () => ui.folder.click() },
      { icon: 'plus', label: 'New folder', run: () => create('folder') }, { icon: 'text', label: 'New text file', run: () => create('newfile') }] : [];
    if (!make.length) out.push(count('Read-only'));
    else if (small) out.push(btn('plus', 'Add', (e) => { const b = e.currentTarget.getBoundingClientRect(); popup(b.left, b.bottom + 4, make); }));
    else out.push(make.map((a) => btn(a.icon, a.label, a.run)));
    out.push(select);
  }
  out.push(gap, btn('reload', 'Refresh', refresh, { only: true }));
  if (S.mode !== 'trash') out.push(btn(S.view === 'grid' ? 'rows' : 'tiles', S.view === 'grid' ? 'Show as list' : 'Show as grid', () => {
    S.view = localStorage.view = S.view === 'grid' ? 'list' : 'grid'; render();
  }, { only: true }));
  ui.tools.replaceChildren(...out.flat().filter(Boolean));
}

function actionsFor(sel) {
  const one = sel.length === 1 ? sel[0] : null, paths = sel.map((e) => e.path), can = mutable(sel);
  const clip = (kind) => () => { S.clip = { kind, paths }; S.picked.clear(); paint(); };
  return [
    { icon: 'down', label: 'Download', run: () => download(sel) },
    !S.readOnly && { icon: 'copy', label: 'Copy', run: clip('copy') },
    can && { icon: 'move', label: 'Move', run: clip('move') },
    can && one && { icon: 'edit', label: 'Rename', run: () => rename(one) },
    { icon: 'info', label: 'Details', run: () => details(sel) },
    can && { icon: 'trash', label: 'Move to trash', short: 'Trash', cls: 'danger', run: () => toTrash(sel) },
  ].filter(Boolean);
}

// ---------- listing ----------
const CHUNK = 200;
let more;
function renderList() {
  more?.disconnect();
  const box = ui.list, top = box.scrollTop;
  if (S.loading) {
    if (S.mode === 'search') box.replaceChildren(h('div', { className: 'empty' }, h('p', {}, 'Searching. Large shares can take up to 30 seconds.')));
    return;
  }
  if (S.error) return box.replaceChildren(h('div', { className: 'empty' }, h('h2', {}, 'This folder can’t be opened'), h('p', {}, S.error), btn('reload', 'Try again', () => load())));
  if (!S.entries.length) return box.replaceChildren(emptyState());

  const grid = S.view === 'grid' && S.mode !== 'trash';
  const holder = grid ? h('div', { className: 'grid' }) : box;
  const parts = [];
  if (S.truncated) parts.push(h('p', { className: 'empty' }, `The search stopped early with ${many(S.entries.length, 'result')}. Search inside a smaller folder to see the rest.`));
  if (atHome() && phone.matches) parts.push(storage(), h('h2', { className: 'part' }, 'Shares'));
  ui.all = null;
  if (!grid && !atHome()) parts.push(headRow());
  if (grid) parts.push(holder);
  box.replaceChildren(...parts.filter(Boolean));
  let shown = 0;
  const end = h('div');
  const add = () => {
    const els = S.entries.slice(shown, shown + CHUNK).map((e) => (grid ? tile(e) : row(e)));
    shown += CHUNK;
    if (grid) holder.append(...els); else end.before(...els);
    if (shown >= S.entries.length) more.disconnect();
  };
  box.append(end);
  more = new IntersectionObserver((x) => x.some((i) => i.isIntersecting) && add(), { root: box, rootMargin: '800px' });
  add();
  if (shown < S.entries.length) more.observe(end);
  while (box.scrollHeight < top + box.clientHeight && shown < S.entries.length) add();
  box.scrollTop = top;
  paint();
}
function emptyState() {
  const [title, text] = S.mode === 'trash' ? ['Trash is empty', 'Files you delete wait here until you delete them forever.']
    : S.mode === 'search' ? ['Nothing found', `No names in this folder contain “${S.query}”.`]
    : S.path === '/' ? ['No shares found', 'Map a folder such as /mnt/user to /data in the container settings, then restart it.']
    : ['This folder is empty', canWrite() && !matchMedia('(pointer: coarse)').matches ? 'Drop files here to upload them.' : ''];
  return h('div', { className: 'empty' }, h('h2', {}, title), text && h('p', {}, text), S.mode === 'files' && canWrite() && btn('up', 'Upload files', () => ui.files.click(), { cls: 'main' }));
}
function headRow() {
  const col = (key, label, cls = '') => h('button', { type: 'button', className: cls, 'aria-label': `Sort by ${label.toLowerCase()}`, onclick: () => {
    S.desc = S.sort === key ? !S.desc : key !== 'name'; S.sort = key;
    localStorage.sort = key; localStorage.desc = S.desc ? '1' : '0';
    sortEntries(); renderList();
  } }, label + (S.sort === key ? (S.desc ? ' ↓' : ' ↑') : ''));
  ui.all = h('input', { type: 'checkbox', 'aria-label': 'Select all', onchange: () => { S.picked = new Set(ui.all.checked ? S.entries.map(keyOf) : []); paint(); } });
  return h('div', { className: 'row head' }, h('label', { className: 'pickbox' }, ui.all), col('name', 'Name'), col('size', 'Size', 'num'), col('mtime', S.mode === 'trash' ? 'Deleted' : 'Modified', 'when'), h('span'));
}
// The browser undoes a cancelled checkbox click after this handler, so paint again.
const pickbox = (e) => h('label', { className: 'pickbox', onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); toggle(e, ev.shiftKey); setTimeout(paint); } }, h('input', { type: 'checkbox', 'aria-label': `Select ${e.name}`, onkeydown: (ev) => { if (ev.key === ' ') { ev.preventDefault(); toggle(e, ev.shiftKey); } } }));
const where = (e) => (S.mode === 'trash' ? `from ${parentOf(e.from)}` : S.mode === 'search' ? `in ${parentOf(e.path)}` : null);
const meta = (e) => (atHome() ? storedOn(e.name) : [bytes(e.size), where(e) ?? (e.mtime && dayFmt.format(e.mtime))].filter(Boolean).join(', '));
function common(e, cls, ...kids) {
  const el = h('div', { className: cls, onclick: (ev) => { if (ev.target.closest('button')) return; if (choosing() && !atHome()) toggle(e, ev.shiftKey); else open(e); }, oncontextmenu: (ev) => {
    ev.preventDefault();
    openMenu(ev.clientX, ev.clientY, e);
  } }, ...kids);
  el.dataset.key = keyOf(e);
  return el;
}
const glyph = (e) => { const k = kindOf(e); return icon(ICONS[k] ? k : 'file', k === 'dir' ? 'dir' : 'file'); };
const nameBtn = (e, pic) => h('button', { type: 'button', className: 'name', title: e.name, onclick: (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.shiftKey || (phone.matches && S.selecting)) return toggle(e, ev.shiftKey);
  if (S.mode === 'trash') { if (!phone.matches) return toggle(e); const b = ev.currentTarget.getBoundingClientRect(); return openMenu(b.left, b.bottom, e); }
  open(e);
} }, pic, h('span', {}, h('b', {}, e.name), where(e) && h('small', {}, where(e)), h('small', { className: 'meta' }, meta(e))));
function row(e) {
  return common(e, 'row', pickbox(e), nameBtn(e, glyph(e)), h('span', { className: 'num' }, atHome() ? storedOn(e.name) : bytes(e.size)), h('span', { className: 'when' }, when(e.mtime)),
    btn('more', `Actions for ${e.name}`, (ev) => {
      ev.stopPropagation();
      const r = ev.currentTarget.getBoundingClientRect(); openMenu(r.right, r.bottom, e);
    }, { only: true }));
}
function tile(e) {
  const pic = h('span', { className: 'pic' }, glyph(e));
  if (hasThumb(e)) pic.replaceChildren(h('img', { loading: 'lazy', alt: '', src: `/api/thumb?path=${enc(e.path)}&v=${e.mtime}`, onerror: () => pic.replaceChildren(glyph(e)) }));
  return common(e, 'tile', pickbox(e), nameBtn(e, pic));
}
/** Reflect selection without rebuilding rows. */
function paint() {
  const cut = new Set(S.clip?.kind === 'move' ? S.clip.paths : []);
  for (const el of ui.list.querySelectorAll('[data-key]')) {
    const on = S.picked.has(el.dataset.key);
    el.classList.toggle('on', on); el.classList.toggle('cut', cut.has(el.dataset.key));
    el.querySelector('input').checked = on;
  }
  if (ui.all) { ui.all.checked = S.picked.size > 0 && S.picked.size === S.entries.length; ui.all.indeterminate = S.picked.size > 0 && !ui.all.checked; }
  renderTools();
}
function toggle(e, range) {
  const i = S.entries.indexOf(e), a = S.entries.findIndex((x) => keyOf(x) === S.anchor);
  if (range && a >= 0) for (const x of S.entries.slice(Math.min(a, i), Math.max(a, i) + 1)) S.picked.add(keyOf(x));
  else { S.picked.has(keyOf(e)) ? S.picked.delete(keyOf(e)) : S.picked.add(keyOf(e)); S.anchor = keyOf(e); }
  paint();
}
function open(e) {
  if (e.type === 'dir') go(e.path);
  else if (e.type === 'blocked') notify('This item is a broken link, points outside your shares, or can’t be read.', { bad: true });
  else preview(e);
}

// ---------- menu ----------
let menu;
const closeMenu = () => { menu?.remove(); menu = null; ui.list?.querySelector('.menued')?.classList.remove('menued'); };
/** The menu for one item, or for the whole selection when the item is part of it. */
function openMenu(x, y, e) {
  popup(x, y, actsOn(S.picked.has(keyOf(e)) ? pickedEntries() : [e]));
  if (menu) [...ui.list.querySelectorAll('[data-key]')].find((el) => el.dataset.key === keyOf(e))?.classList.add('menued');
}
function popup(x, y, acts) {
  closeMenu();
  if (!acts.length) return;
  menu = h('div', { className: 'menu' }, acts.map((a) => btn(a.icon, a.label, () => { closeMenu(); a.run(); }, { cls: a.cls })));
  document.body.append(menu);
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8))}px`;
  menu.querySelector('button').focus();
}
addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) closeMenu(); });

// ---------- dialogs and notices ----------
/** Resolves to the pressed action's value (or the typed text), or null if dismissed. */
function ask({ title, body, input, actions }) {
  return new Promise((done) => {
    const field = input !== undefined && h('input', { className: 'field', value: input, 'aria-label': title, autocomplete: 'off', spellcheck: false });
    let result = null;
    const finish = (v) => { result = v; d.close(); };
    const last = actions.at(-1);
    const d = h('dialog', { className: 'ask', onclose: () => { d.remove(); done(result); } },
      h('form', { onsubmit: (e) => { e.preventDefault(); if (!field) finish(last.value); else if (field.value.trim()) finish(field.value); } },
        h('h2', {}, title), body && h('div', { className: 'body' }, body), field,
        h('div', { className: 'acts' }, last.value !== 'close' && h('button', { type: 'button', className: 'btn', onclick: () => finish(null) }, 'Cancel'),
          actions.map((a) => h('button', { type: a === last ? 'submit' : 'button', className: `btn ${a === last ? 'main' : ''}`, onclick: a === last ? null : () => finish(a.value) }, a.label)))));
    document.body.append(d); d.showModal();
    if (field) { field.focus(); const dot = input.lastIndexOf('.'); field.setSelectionRange(0, dot > 0 ? dot : input.length); }
  });
}
function notify(text, { bad = false, action, ms = bad ? 12000 : 6000 } = {}) {
  const el = h('div', { className: `note ${bad ? 'bad' : 'plain'}` }, h('div', {}, text), action && btn(null, action.label, () => { el.remove(); action.run(); }), btn('close', 'Dismiss', () => el.remove(), { only: true }));
  if (!bad) ui.dock?.querySelectorAll('.note.plain').forEach((n) => n.remove()); // only the latest
  ui.dock?.append(el);
  setTimeout(() => el.remove(), ms);
}
const fail = (e) => { if (!e.quiet && e.name !== 'AbortError') notify(e.message, { bad: true }); };
const attempt = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { fail(e); } };

// ---------- actions ----------
const create = attempt(async (what) => {
  const at = S.path;
  const name = await ask({ title: what === 'folder' ? 'New folder' : 'New text file', input: what === 'folder' ? '' : 'untitled.txt', actions: [{ label: what === 'folder' ? 'Create folder' : 'Create file' }] });
  if (name == null) return;
  await api('POST', `/api/${what}`, { path: at, name }); refresh();
});
const rename = attempt(async (e) => {
  const name = await ask({ title: `Rename “${e.name}”`, input: e.name, actions: [{ label: 'Rename' }] });
  if (name == null || name === e.name) return;
  await api('POST', '/api/rename', { path: e.path, name }); refresh();
});
const labelStore = attempt(async (p) => {
  const label = await ask({ title: 'Name this storage', body: `${bytes(p.total)} in total. Only used by: ${p.shares.join(', ')}.`, input: p.label, actions: [{ label: 'Save name' }] });
  if (label == null || label === p.label) return;
  await api('POST', '/api/label', { shares: p.shares, label }); await loadStorage();
});
const run = attempt(async (url, data) => { await api('POST', url, data); pollJobs(); });
const toTrash = (sel) => run('/api/trash', { paths: sel.map((e) => e.path) });
async function purge(items) {
  const ok = await ask({ title: `Delete ${many(items.length, 'item')} forever?`, body: 'This can’t be undone.', actions: [{ label: 'Delete forever', value: true }] });
  if (ok) run('/api/trash/purge', { ids: items.map(keyOf) });
}
async function resolveConflicts(target, names) {
  const { names: hit } = await api('POST', '/api/conflicts', { target, names });
  if (!hit.length) return 'keep';
  return ask({
    title: hit.length === 1 ? `“${hit[0]}” already exists here` : `${many(hit.length, 'item')} already exist here`,
    body: 'Replacing moves the existing version to the trash. A replaced folder is swapped whole, not merged.',
    actions: [{ label: 'Skip', value: 'skip' }, { label: 'Replace', value: 'replace' }, { label: 'Keep both', value: 'keep' }],
  });
}
const paste = attempt(async () => {
  if (!S.clip || !canWrite()) return;
  const { kind, paths } = S.clip, target = S.path;
  // Pasting a copy beside its original always makes a second copy; no need to ask.
  const away = paths.filter((p) => parentOf(p) !== target);
  const conflict = away.length ? await resolveConflicts(target, away.map((p) => p.split('/').at(-1))) : 'keep';
  if (!conflict) return;
  await api('POST', `/api/${kind}`, { paths, target, conflict });
  S.clip = null; paint(); pollJobs();
});
const save = (url) => { const a = h('a', { href: url, download: '' }); document.body.append(a); a.click(); a.remove(); };
const download = attempt(async (sel) => {
  if (sel.length === 1 && sel[0].type === 'file') return save(fileUrl(sel[0].path, true));
  const { id } = await api('POST', '/api/zip', { paths: sel.map((e) => e.path) });
  save(`/api/zip?id=${id}`);
});
async function details(sel) {
  const total = h('dd', {}, 'Adding up');
  const fact = (k, v) => [h('dt', {}, k), v instanceof Node ? v : h('dd', {}, v)];
  const e = sel[0], ctl = new AbortController();
  const p = ask({
    title: sel.length === 1 ? e.name : many(sel.length, 'item'),
    body: h('dl', { className: 'facts' }, sel.length === 1 && [fact('Folder', parentOf(e.path)), fact('Modified', when(e.mtime))], fact('Size', total)),
    actions: [{ label: 'Close', value: 'close' }],
  });
  api('POST', '/api/size', { paths: sel.map((x) => x.path) }, ctl.signal).then((r) => {
    total.textContent = `${bytes(r.bytes)} (${r.bytes.toLocaleString()} bytes)` + (r.files + r.folders > 1 ? `, ${many(r.files, 'file')} and ${many(r.folders, 'folder')} inside` : '');
  }, (err) => { if (err.name !== 'AbortError') total.textContent = err.message; });
  await p; ctl.abort();
}

// ---------- background jobs ----------
const seen = new Map(); // job id -> its notice, or null once reported
let polling = false, firstPoll = true;
const DOING = { copy: 'Copying', move: 'Moving', trash: 'Moving to trash', restore: 'Restoring', purge: 'Deleting' };
const DID = { copy: 'Copied', move: 'Moved', trash: 'Moved to trash:', restore: 'Restored', purge: 'Deleted' };
async function pollJobs() {
  if (polling) return;
  polling = true;
  try {
    for (let busy = true; busy && ui.dock;) {
      const { jobs } = await api('GET', '/api/jobs');
      busy = false;
      let finished = false;
      for (const j of jobs) {
        if (j.state === 'running') { busy = true; showJob(j); continue; }
        if (seen.get(j.id) === null) continue;
        seen.get(j.id)?.remove(); seen.set(j.id, null);
        if (firstPoll) continue; // finished before this page was opened
        finished = true; report(j);
      }
      firstPoll = false;
      if (finished) refresh();
      if (busy) await new Promise((r) => setTimeout(r, 400));
    }
  } catch (e) { fail(e); } finally { polling = false; }
}
function progressNote(onCancel) {
  const text = h('div', {}), bar = h('progress', { max: 1 }), wrap = h('div', {}, text, bar);
  const el = h('div', { className: 'note' }, wrap, btn(null, 'Cancel', onCancel));
  el.set = (t, v) => { text.textContent = t; if (v == null) bar.removeAttribute('value'); else bar.value = v; };
  ui.dock.append(el);
  return el;
}
function showJob(j) {
  let el = seen.get(j.id);
  if (!el) { el = progressNote(() => api('POST', '/api/jobs/cancel', { id: j.id }).catch(fail)); seen.set(j.id, el); }
  const named = ['copy', 'move', 'trash'].includes(j.kind);
  el.set(`${DOING[j.kind]} ${named ? `“${j.current}”` : many(j.count, 'item')}${j.total ? `, ${bytes(j.done)} of ${bytes(j.total)}` : ''}`, j.total ? j.done / j.total : null);
}
function report(j) {
  if (j.state === 'cancelled') return notify(`${DOING[j.kind]} was cancelled. Items already finished stay where they are.`);
  if (j.errors.length) {
    const first = j.errors[0];
    return notify(`${DOING[j.kind]} failed for ${j.errors.length} of ${many(j.count, 'item')}. ${first.name}: ${first.message}`, { bad: true });
  }
  notify(`${DID[j.kind]} ${many(j.count, 'item')}`, { action: j.kind === 'trash' && { label: 'Undo', run: () => run('/api/trash/restore', { ids: j.trashed }) } });
}

// ---------- upload ----------
function pickUpload(input) {
  const items = [...input.files].map((file) => ({ file, rel: file.webkitRelativePath || file.name }));
  input.value = '';
  upload(items);
}
let uploading = 0;
const upload = attempt(async (items) => {
  if (!items.length) return;
  const target = S.path;
  const conflict = await resolveConflicts(target, items.map((i) => i.rel));
  if (!conflict) return;
  const total = items.reduce((n, i) => n + i.file.size, 0), errors = [];
  let sent = 0, xhr, stopped = false;
  const note = progressNote(() => { stopped = true; xhr?.abort(); });
  uploading++;
  for (const [n, { file, rel }] of items.entries()) {
    if (stopped) break;
    const show = (loaded) => note.set(`Uploading ${n + 1} of ${items.length}, ${bytes(sent + loaded)} of ${bytes(total)}`, total ? (sent + loaded) / total : null);
    show(0);
    const err = await new Promise((done) => {
      xhr = new XMLHttpRequest();
      xhr.open('PUT', `/api/upload?path=${enc(target)}&name=${enc(rel)}&conflict=${conflict}`);
      xhr.setRequestHeader('X-Drivebay', '1');
      xhr.upload.onprogress = (e) => show(e.loaded);
      xhr.onload = () => { let m; try { m = JSON.parse(xhr.response).error; } catch { /* none */ } done(xhr.status === 200 ? null : m ?? 'The upload failed.'); };
      xhr.onerror = () => done('The connection dropped.'); xhr.onabort = () => done(null);
      xhr.send(file);
    });
    if (err) errors.push(`${rel}: ${err}`);
    sent += file.size;
  }
  uploading--;
  note.remove();
  if (stopped) notify('Upload cancelled. Files that had finished were kept.');
  else if (errors.length) notify(`${errors.length} of ${many(items.length, 'file')} didn’t upload. ${errors[0]}`, { bad: true });
  else notify(`Uploaded ${many(items.length, 'file')}`);
  refresh();
});
addEventListener('beforeunload', (e) => { if (uploading) e.preventDefault(); });

function bindDrop(el) {
  let depth = 0;
  const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
  el.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; ui.drop.textContent = canWrite() ? 'Drop to upload here' : 'Open a share to upload files'; ui.drop.hidden = false; } });
  el.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; ui.drop.hidden = true; } });
  el.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  el.addEventListener('drop', attempt(async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; ui.drop.hidden = true;
    if (!canWrite()) return;
    const roots = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
    const out = [];
    const walk = async (en, prefix) => {
      if (en.isFile) return out.push({ file: await new Promise((ok, no) => en.file(ok, no)), rel: prefix + en.name });
      const reader = en.createReader();
      for (let batch; (batch = await new Promise((ok, no) => reader.readEntries(ok, no))).length;) for (const x of batch) await walk(x, `${prefix}${en.name}/`);
    };
    for (const r of roots) await walk(r, '');
    await upload(out);
  }));
}

// ---------- preview and text editing ----------
function preview(first) {
  const files = S.entries.filter((e) => e.type === 'file');
  let e = first, dirty = false, textarea, info;
  const title = h('h2', {}), stage = h('div', { className: 'stage' });
  const saveBtn = btn(null, 'Save', attempt(saveText), { cls: 'main', hidden: true });
  const step = async (n) => {
    const next = files[files.indexOf(e) + n];
    if (next && await leave()) show(next);
  };
  const prev = btn('prev', 'Previous file', () => step(-1), { only: true }), next = btn('next', 'Next file', () => step(1), { only: true });
  // The open file is a step in the history, so swiping or pressing Back closes it.
  let leaving = false;
  const close = () => { if (!leaving) { leaving = true; if (history.state?.view) history.back(); else onBack(); } };
  const onBack = async () => {
    if (!d.isConnected) return removeEventListener('popstate', onBack);
    leaving = true;
    if (await leave()) d.close();
    else if (d.isConnected) { history.pushState({ view: 1 }, ''); leaving = false; }
  };
  const d = h('dialog', { className: 'view', tabIndex: -1, oncancel: (ev) => { ev.preventDefault(); close(); }, onclose: () => { removeEventListener('popstate', onBack); d.remove(); }, onkeydown: (ev) => {
    if (/^(TEXTAREA|VIDEO|AUDIO|INPUT)$/.test(ev.target.tagName)) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 's' && textarea) { ev.preventDefault(); if (dirty) saveBtn.click(); }
      return;
    }
    if (ev.key === 'ArrowLeft') step(-1); if (ev.key === 'ArrowRight') step(1);
  } }, h('div', {}, h('header', {}, title, saveBtn, prev, next, btn('down', 'Download', () => download([e]), { only: true }), btn('close', 'Close', close, { only: true })), stage));

  const leave = async () => !dirty || !!(await ask({ title: 'Discard your changes?', body: `“${e.name}” has edits that aren’t saved.`, actions: [{ label: 'Discard changes', value: true }] }));
  const nothing = (msg) => h('div', { className: 'empty' }, h('h2', {}, e.name), h('p', {}, msg), btn('down', 'Download', () => download([e]), { cls: 'main' }));
  async function saveText() {
    const at = e, sent = textarea.value;
    const r = await api('PUT', '/api/text', { path: at.path, text: info.crlf ? sent.replace(/\n/g, '\r\n') : sent, mtime: info.mtime });
    if (e !== at) return;
    info.mtime = r.mtime; dirty = textarea.value !== sent; saveBtn.disabled = !dirty;
    notify(`Saved ${at.name}`); load({ keep: true });
  }
  async function show(target) {
    e = target; dirty = false; textarea = null; saveBtn.hidden = true;
    title.textContent = e.name;
    const i = files.indexOf(e); prev.disabled = i <= 0; next.disabled = i < 0 || i >= files.length - 1;
    // A disabled button loses focus, and the arrow keys with it.
    if (!d.contains(document.activeElement) || document.activeElement.disabled) d.focus();
    const src = fileUrl(e.path), kind = kindOf(e);
    const bad = (msg) => () => { if (e === target) stage.replaceChildren(nothing(msg)); };
    if (kind === 'image') return stage.replaceChildren(h('img', { src, alt: e.name, onerror: bad('This image can’t be shown in the browser.') }));
    if (kind === 'video' || kind === 'audio') return stage.replaceChildren(h(kind, { src, controls: true, autoplay: true, onerror: bad(`Your browser can’t play this ${kind} format.`) }));
    if (kind === 'pdf') return stage.replaceChildren(h('iframe', { src, title: e.name }));
    stage.replaceChildren();
    try {
      const r = await api('GET', `/api/text?path=${enc(e.path)}`);
      if (e !== target) return;
      info = { mtime: r.mtime, crlf: r.text.includes('\r\n') };
      const ro = S.readOnly;
      textarea = h('textarea', { value: r.text, readOnly: ro, spellcheck: false, 'aria-label': e.name, oninput: () => { dirty = true; saveBtn.disabled = false; } });
      saveBtn.hidden = ro; saveBtn.disabled = true;
      stage.replaceChildren(textarea);
      textarea.setSelectionRange(0, 0);
    } catch (err) { if (e === target && !err.quiet) stage.replaceChildren(nothing(err.message)); }
  }
  let from = null;
  stage.addEventListener('touchstart', (ev) => { const t = ev.touches[0]; from = ev.touches.length === 1 && kindOf(e) === 'image' && visualViewport.scale < 1.05 && t.clientX > 30 && t.clientX < innerWidth - 30 ? t : null; }, { passive: true });
  stage.addEventListener('touchend', (ev) => {
    const t = ev.changedTouches[0], dx = from ? t.clientX - from.clientX : 0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(t.clientY - from.clientY)) step(dx < 0 ? 1 : -1);
    from = null;
  });
  history.pushState({ view: 1 }, ''); addEventListener('popstate', onBack);
  document.body.append(d); d.showModal(); show(first);
}

// ---------- keyboard ----------
addEventListener('keydown', (ev) => {
  if (menu) {
    if (ev.key === 'Escape') { closeMenu(); return; }
    const items = [...menu.querySelectorAll('button')], i = items.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); items[(i + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
    return;
  }
  if (!ui.list || S.loading || document.querySelector('dialog[open]')) return;
  if (/^(INPUT|TEXTAREA)$/.test(ev.target.tagName) && ev.target.type !== 'checkbox') return;
  const sel = pickedEntries(), mod = ev.ctrlKey || ev.metaKey, key = ev.key.toLowerCase(), files = S.mode !== 'trash';
  const act = (label) => files && sel.length && actionsFor(sel).find((a) => a.label === label)?.run;
  let fn;
  if (mod && key === 'a') fn = () => { S.picked = new Set(S.entries.map(keyOf)); paint(); };
  else if (mod && key === 'c' && !String(getSelection())) fn = act('Copy');
  else if (mod && key === 'x') fn = act('Move');
  else if (mod && key === 'v' && S.clip) fn = paste;
  else if (mod || ev.altKey) return;
  else if (key === 'delete') fn = files ? act('Move to trash') : sel.length && !S.readOnly && (() => purge(sel));
  else if (key === 'f2') fn = act('Rename');
  else if (key === '/') fn = () => ui.search.focus();
  else if (key === 'escape' && (S.picked.size || S.selecting)) fn = doneSelecting;
  else if (key === 'backspace' && files && S.path !== '/') fn = () => go(parentOf(S.path));
  else if (key === 'arrowdown' || key === 'arrowup') fn = () => {
    const names = [...ui.list.querySelectorAll('.name')], i = names.indexOf(document.activeElement.closest('[data-key]')?.querySelector('.name'));
    names[Math.max(0, Math.min(names.length - 1, i + (key === 'arrowdown' ? 1 : -1)))]?.focus();
  };
  if (fn) { ev.preventDefault(); fn(); }
});
addEventListener('hashchange', () => {
  if (!ui.list) return;
  closeMenu(); ui.rail.classList.remove('open');
  document.querySelectorAll('dialog.ask').forEach((d) => d.close());
  navigate();
});
phone.addEventListener('change', () => { S.selecting = false; render(); });

start();
