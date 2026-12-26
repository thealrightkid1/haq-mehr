// api.js: one way to talk to the app. When the page is opened from a plain file server there is no backend,
// so the same calls are answered from dev-data.js and settings are kept in localStorage.
const token = document.querySelector('meta[name="home-token"]')?.content || '';
export const live = !!token && !/[{}<>]|TOKEN/.test(token);
const q = new URLSearchParams(location.search);

async function call(path, opt = {}) {
  const r = await fetch(path, { cache: 'no-store', ...opt });
  if (!r.ok) { let m = ''; try { m = (await r.json()).error || ''; } catch { /* plain error page */ } const e = new Error(m || `The app answered ${r.status}`); e.status = r.status; throw e; }
  return r.status === 204 ? {} : r.json().catch(() => ({}));
}
const post = (path, body = {}, extra = {}) => call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Home-Token': token }, body: JSON.stringify(body), ...extra });

const real = {
  data: () => call('/api/data'),
  search: s => call('/api/search?q=' + encodeURIComponent(s)),
  settings: s => post('/api/settings', s),
  remember: m => post('/api/memory', m),
  update: m => post('/api/memory/update', m),
  forget: (id, leaving) => post('/api/memory/forget', { id }, { keepalive: !!leaving }),
  pin: p => post('/api/pin', p),
  upload: (file, board, name) => call(`/api/pin/upload?board=${encodeURIComponent(board)}&name=${encodeURIComponent(name || file.name)}`, { method: 'POST', headers: { 'X-Home-Token': token, 'Content-Type': file.type || 'application/octet-stream' }, body: file }),
  movePin: (id, board) => post('/api/pin/move', { id, board }),
  removePin: id => post('/api/pin/remove', { id }),
  connect: (url, board) => post('/api/connect', { url, ...(board ? { board } : {}) }),
  disconnect: id => post('/api/disconnect', { id }),
  sync: () => post('/api/sync'),
  setup: () => call('/api/setup'),
  setupStep: (step, body) => post('/api/setup/' + step, body),
  widgets: () => call('/api/widgets'),
  widget: w => post('/api/widgets', w),
  app: (action, value) => post('/api/app', { action, value }),
  events(fn) { let es; const open = () => { es = new EventSource('/api/events'); es.onmessage = fn; es.addEventListener('changed', fn); }; open(); return () => es.close(); },
};

function makeFake() {
  const wait = v => new Promise(r => setTimeout(() => r(structuredClone(v)), 40)), KEY = 'yaad-settings';
  let D, S, memories = [], boards = [], sources = [], setup, widgets, name, settings = {}, k = 0, first = q.get('setup') === '1';
  const ready = import('./dev-data.js').then(m => {
    D = m; name = first ? '' : m.NAME; setup = structuredClone(m.SETUP); widgets = structuredClone(m.WIDGETS);
    if (!first) { memories = m.makeItems(q.has('n') ? +q.get('n') : undefined); boards = q.get('boards') === '0' ? [] : structuredClone(m.BOARDS); sources = structuredClone(m.SOURCES); }
    else { setup.firstRun = true; setup.clients.forEach(c => { c.connected = false; }); setup.saving = { on: false, available: true }; setup.skills.forEach(s => { s.installed = false; }); setup.login = false; }
    if (q.get('platform')) setup.platform = q.get('platform');
    try { settings = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { settings = {}; }
    if (first) settings = {};
    if (settings.name && !first) name = settings.name;
  });
  const board = b => { let x = boards.find(y => y.board === b); if (!x) boards.push(x = { board: b, pins: [] }); return x; };
  const step = fn => async (...a) => { await ready; return wait(fn(...a) ?? {}); };
  const f = {
    data: step(() => ({ name, settings, memories, boards, sources, stats: { memories: memories.length, pins: boards.reduce((s, b) => s + b.pins.length, 0), sessions: 14 } })),
    search: step(s => { const w = s.toLowerCase(); return { results: memories.filter(m => (m.title + ' ' + m.text).toLowerCase().includes(w)).slice(0, 12).map(m => ({ id: m.id, kind: 'memory', title: m.title, text: m.text })) }; }),
    settings: step(s => { settings = { ...settings, ...s }; if (s.name) name = s.name; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private window */ } return settings; }),
    remember: step(m => { const now = new Date().toISOString(), x = { id: 'new-' + (++k) + '-' + Date.now().toString(36), title: m.title || m.text.split(/\s+/).slice(0, 9).join(' '), text: m.text, type: m.type || 'fact', project: '', tags: [], created: now, updated: now, by: 'you' }; memories = [x, ...memories]; return x; }),
    update: step(({ id, text }) => { const m = memories.find(x => x.id === id); if (m) { m.text = text; m.updated = new Date().toISOString(); } return m; }),
    forget: step(id => { memories = memories.filter(m => m.id !== id); }),
    pin: step(p => { const x = { id: 'pin-new-' + (++k), src: '', w: 800, h: 600, title: p.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60), url: p.url, note: p.note || '', tone: '#B9B4AA', saved: new Date().toISOString() }; board(p.board || 'Unsorted').pins.unshift(x); return x; }),
    async upload(file, b, nm) { await ready; const src = URL.createObjectURL(file), im = new Image(); im.src = src; await im.decode().catch(() => {}); const x = { id: 'pin-new-' + (++k), src, w: im.naturalWidth || 800, h: im.naturalHeight || 800, title: (nm || file.name).replace(/\.\w+$/, ''), url: '', note: '', tone: '#B9B4AA', saved: new Date().toISOString() }; board(b).pins.unshift(x); return x; },
    movePin: step((id, b) => { let x; boards.forEach(y => { const i = y.pins.findIndex(p => p.id === id); if (i >= 0) [x] = y.pins.splice(i, 1); }); if (x) board(b).pins.unshift(x); boards = boards.filter(y => y.pins.length); }),
    removePin: step(id => { boards.forEach(y => { y.pins = y.pins.filter(p => p.id !== id); }); boards = boards.filter(y => y.pins.length); }),
    connect: step((url, b) => { const kind = /pinterest|pin\.it/.test(url) ? 'pinterest' : /are\.na/.test(url) ? 'arena' : 'web', nm = b || decodeURIComponent(url.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() || 'Board').replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()); const s = { id: 'src-' + (++k + 1), kind, url, board: nm, last_sync: new Date().toISOString(), count: 9 }; sources.push(s); if (first && D) boards.push(structuredClone(D.BOARDS[boards.length % D.BOARDS.length])); return s; }),
    disconnect: step(id => { sources = sources.filter(s => s.id !== id); }),
    sync: step(() => { sources.forEach(s => { s.last_sync = new Date().toISOString(); }); return { sources }; }),
    setup: step(() => setup),
    setupStep: step((what, b = {}) => {
      if (what === 'name') name = b.name;
      if (what === 'connect') { const c = setup.clients.find(x => x.id === b.client); c.connected = b.on; }
      if (what === 'skills') setup.skills.forEach(s => { s.installed = b.on; });
      if (what === 'saving') setup.saving = { on: b.on };
      if (what === 'bypass') setup.bypass = { on: b.on, previous: 'default' };
      if (what === 'done') { setup.firstRun = false; first = false; memories = D.makeItems(26); }
      return setup;
    }),
    widgets: step(() => widgets),
    widget: step(w => { Object.assign(widgets.find(x => x.id === w.id), w); return widgets; }),
    app: step((a, v) => { if (a === 'login') setup.login = v; if (a === 'shortcut') setup.shortcut = v; return setup; }),
    events: () => () => {},
  };
  return f;
}
export const api = live ? real : makeFake();
