// yaad.js: what every widget page shares. Data, colours, dragging, the right-click menu and the bridge to its window.
// Opened as an ordinary web page (no /widgets/ in front of the path) it runs on invented sample data.
import { byId, PAD, defaults } from '../catalog.js';
import { fromLch, lch, luma, mix } from './color.js';

const Q = new URLSearchParams(location.search), bridge = window.yaadWidget || null, root = document.documentElement;
export const served = location.pathname.startsWith('/widgets/');
export const id = root.dataset.widget, spec = byId(id);
export const base = served ? '/' : new URL('../../../home/', import.meta.url).pathname;   // where the main window's own modules live
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !Q.has('motion');
export const dpr = () => Math.max(1, Math.min(3, window.devicePixelRatio || 1));
root.classList.toggle('reduced', reduced); root.classList.add('loading');

export const w = { id, spec, pad: PAD, size: Q.get('size') || spec.size, settings: { ...defaults(spec) }, onTop: false, still: false, battery: false, data: null, today: null, dark: false, palette: null, inWindow: !!bridge };
for (const s of spec.settings) if (Q.has(s.key)) w.settings[s.key] = Q.get(s.key);

const ears = {}; export const on = (what, fn) => { (ears[what] ||= []).push(fn); }; const tell = (what, v) => { for (const f of ears[what] || []) f(v); };
export const box = () => ({ w: spec.body[w.size][0], h: spec.body[w.size][1] });

// ------------------------------------------------------------------ talking to the app
let token = null;
async function key() {
  if (token) return token; const m = document.querySelector('meta[name="home-token"]')?.content; if (m && !/[{%]/.test(m)) return token = m;
  const t = await (await fetch(base)).text(); return token = new DOMParser().parseFromString(t, 'text/html').querySelector('meta[name="home-token"]')?.content || '';
}
export async function get(path) { const r = await fetch(base + 'api/' + path, { cache: 'no-store' }); if (!r.ok) throw new Error('The app answered ' + r.status); return r.json(); }
export async function post(path, body) {
  if (!served) return (await import('./sample.js')).answer(path, body);
  const raw = body instanceof Blob, r = await fetch(base + 'api/' + path, { method: 'POST', headers: { 'X-Home-Token': await key(), 'Content-Type': raw ? body.type || 'application/octet-stream' : 'application/json' }, body: raw ? body : JSON.stringify(body || {}) });
  const out = await r.json().catch(() => ({})); if (!r.ok || out.error) throw new Error(out.error || 'The app answered ' + r.status); return out;
}
export const picture = pin => { const s = pin?.src || ''; return /^(https?:|blob:|data:|\/)/.test(s) ? s : base + 'media/' + s.replace(/^media\//, ''); };
export const openLink = url => { if (!/^https?:/i.test(url || '')) return; bridge ? bridge.open(url) : window.open(url, '_blank', 'noopener'); };
export const openApp = () => post('app', { action: 'open-home' }).catch(() => {});
export const close = () => bridge ? bridge.close() : tell('close');
export function setSetting(k, v) { if (w.settings[k] === v) return; w.settings = { ...w.settings, [k]: v }; bridge?.settings({ [k]: v }); tell('settings', k); }

// ------------------------------------------------------------------ colours: a set of paper stocks mixed from her palette
export const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];
const LIGHT = { ground: '#EFEDEA', ink: '#22201E' }, DARK = { ground: '#1A1918', ink: '#EFEBE6' };
const HUES = { 'how-i-work': '#4F7F6B', like: '#D6426A', dislike: '#56698F', idea: '#E39A2D', history: '#8C5F93', decision: '#2C7E88', lesson: '#7C9A3A', person: '#E27358', fact: '#8B8781', reference: '#3F78B8' };
function theme(settings = {}) {
  const p = settings.palette && typeof settings.palette === 'object' ? settings.palette : settings, wish = Q.get('theme') || settings.theme || settings.mode || settings.appearance;
  const system = matchMedia('(prefers-color-scheme: dark)').matches; let dark = wish === 'dark' ? true : wish === 'light' ? false : p.ground ? luma(p.ground) < .2 : system;
  const D = dark ? DARK : LIGHT, fits = p.ground && (luma(p.ground) < .2) === dark, ground = fits ? p.ground : D.ground, ink = fits && p.ink ? p.ink : D.ink, types = { ...HUES, ...(p.types || {}) };
  const g = lch(ground), sheet = dark ? fromLch(Math.min(.32, Math.max(.27, g[0] + .06)), Math.min(.02, g[1]), g[2]) : fromLch(Math.max(.975, g[0]), Math.min(.012, g[1]), g[2]);
  const stock = (type, deep = 0) => { const c = lch(types[type] || HUES[type] || ink), C = Math.min(1, c[1] / .1); return dark ? fromLch(.36 + deep * .14, (.045 + deep * .05) * C, c[2]) : fromLch(.905 - deep * .2, (.05 + deep * .08) * C, c[2]); };
  w.dark = dark; w.palette = { ground, ink, types, sheet, soft: mix(ink, sheet, dark ? .36 : .34), stock };
  root.classList.toggle('dark', dark); const S = root.style;
  S.setProperty('--sheet', sheet); S.setProperty('--ink', ink); S.setProperty('--soft', w.palette.soft);
  S.setProperty('--edge', dark ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.95)'); S.setProperty('--under', dark ? 'rgba(0,0,0,.34)' : 'rgba(58,40,26,.13)');
}

// ------------------------------------------------------------------ data
const list = x => Array.isArray(x) ? x : x ? [x] : [];
const DAY = 864e5; export const today = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const when = m => +new Date(m.created || m.updated || 0) || 0;
let had = 0;
export async function refresh() {
  const [d, t] = served ? await Promise.all([get('data'), get('today').catch(() => ({}))]) : await import('./sample.js').then(m => m.sample(Q));
  const mem = list(d.memories || d.items), boards = list(d.boards);
  w.data = { name: d.name || '', settings: d.settings || {}, memories: mem, boards, pins: boards.flatMap(b => list(b.pins).map(p => ({ ...p, board: p.board || b.board }))) };
  const as = m => typeof m === 'string' ? { id: 'l' + hash(m), text: m, title: m } : m;
  w.today = { memory: t?.memory ? as(t.memory) : null, pin: t?.pin || null, palette: list(t?.palette).filter(x => /^#?[0-9a-f]{3,8}$/i.test(x)), learned: list(t?.learned).map(as), husband: typeof t?.husband === 'object' ? t.husband?.text : t?.husband };
  theme(w.data.settings); had = today(); tell('data');
}
export const recent = days => { const t = Date.now() - days * DAY; const a = w.data.memories.filter(m => when(m) > t).sort((a, b) => when(b) - when(a)); return a.length || days > 7 ? a : w.today.learned; };
const KIND = { 'how-i-work': 'How you work', like: 'You like', dislike: 'You dislike', idea: 'Your idea', history: 'Your history', decision: 'You decided', lesson: 'You learned', person: 'Someone you know', fact: 'A fact', reference: 'A reference' };
export const kind = t => KIND[t] || 'Kept';
export function ago(m) { const t = when(m); if (!t) return ''; const d = Math.floor((Date.now() - t) / DAY); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 7 ? new Date(t).toLocaleDateString('en', { weekday: 'long' }) : new Date(t).toLocaleDateString('en', { month: 'long', ...(d > 330 ? { year: 'numeric' } : { day: 'numeric' }) }); }
// which of n things to show now: steady for the day (or hour), and one further for every click
export const turn = (n, extra = 0) => { if (!n) return 0; const c = w.settings.when === 'click' ? 0 : w.settings.when === 'hour' ? Math.floor(Date.now() / 36e5) : Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY); return (((hash(id) % 97) + c * 7 + extra) % n + n) % n; };

// ------------------------------------------------------------------ the window around the page
const field = t => t.closest?.('input, textarea, select, [contenteditable], [data-still]');
let press = null, moved = false, through = false;
addEventListener('pointerdown', e => { if (e.button === 0 && !field(e.target)) { press = { x: e.screenX, y: e.screenY, id: e.pointerId, t: e.target }; moved = false; } }, true);
addEventListener('pointermove', e => {
  if (press && !moved && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { moved = true; root.classList.add('moving'); try { root.setPointerCapture(press.id); } catch { } bridge?.drag(true); tell('drag'); }
  if (press && !e.buttons) drop();
}, true);
const drop = () => { if (moved) { bridge?.drag(false); root.classList.remove('moving'); setTimeout(() => { moved = false; }); } press = null; };
addEventListener('pointerup', drop, true); addEventListener('pointercancel', drop, true);
addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
export const dragging = () => moved;
// empty desktop around the object stays the desktop: clicks there go to whatever is underneath
if (bridge && !spec.summoned) addEventListener('mousemove', e => { if (press) return; const t = document.elementFromPoint(e.clientX, e.clientY), out = !t || t === root || t === document.body; if (out !== through) bridge.through(through = out); }, { passive: true });

const choices = { boards: () => [['', 'All boards'], ...w.data.boards.map(b => [b.board, b.board])], types: () => [['', 'Anything'], ...TYPES.filter(t => w.data.memories.some(m => m.type === t)).map(t => [t, KIND[t]])], worlds: () => w.worlds || [] };
export const extras = [];                                 // a widget can add its own lines to the menu: {id, label, run}
const menu = at => bridge?.menu({ ...(at || {}), values: Object.fromEntries(spec.settings.filter(s => s.from).map(s => [s.key, w.data ? choices[s.from]() : []])), extras: extras.filter(x => !x.when || x.when()).map(x => [x.id, x.label]) });
addEventListener('contextmenu', e => { if (e.target.closest?.('textarea, input')) return; e.preventDefault(); if (bridge) { const key = e.button !== 2; menu(key ? { x: Math.round(innerWidth / 2), y: Math.round(innerHeight / 2) } : null); } else tell('menu', e); });
addEventListener('keydown', e => {
  const cmd = e.ctrlKey || e.metaKey, step = e.shiftKey ? 1 : 10, dir = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (cmd && e.key === ',') { e.preventDefault(); menu({ x: Math.round(innerWidth / 2), y: Math.round(innerHeight / 2) }); }
  else if (cmd && dir && !field(e.target)) { e.preventDefault(); bridge?.nudge(...dir); }
});
export function outline(x, y, wd, h) { bridge?.outline([x, y, wd, h].map(Math.round)); }

function fit() { const b = box(); root.dataset.size = w.size; root.style.setProperty('--w', b.w + 'px'); root.style.setProperty('--h', b.h + 'px'); }
function take(s) {
  const size = s.size && s.size !== w.size, set = s.settings && JSON.stringify({ ...w.settings, ...s.settings }) !== JSON.stringify(w.settings);
  if (s.settings) w.settings = { ...w.settings, ...s.settings }; if (s.size) w.size = s.size; w.onTop = !!s.onTop; w.battery = !!s.battery; w.still = !!s.still; fit();
  if (size) tell('size'); if (set) tell('settings'); tell('power');
}
const dress = () => new Promise(async go => {              // a trace of tooth in the paper, made once
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), r = (s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0, (s >>> 0) / 4294967296))(77);
  const f = new Float32Array(n * n); for (let i = 0; i < f.length; i++) f[i] = r() - .5;
  for (let i = 0; i < 900; i++) { let px = r() * n, py = r() * n, a = r() * 6.3; const v = r() - .5; for (let k = 0; k < 9; k++) { f[((py | 0) & 255) * n + ((px | 0) & 255)] += v * .9; px += Math.cos(a); py += Math.sin(a); a += (r() - .5) * .5; } }
  for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const at = (a, b) => f[((b + n) & 255) * n + ((a + n) & 255)], v = at(i, y) * .5 + (at(i + 1, y) + at(i - 1, y) + at(i, y + 1) + at(i, y - 1)) * .22, k = (y * n + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v > 0 ? 255 : 30; im.data[k + 3] = Math.min(255, Math.abs(v) * 26); }
  x.putImageData(im, 0, 0); c.toBlob(b => { root.style.setProperty('--grain', `url(${URL.createObjectURL(b)})`); go(c); });
});
export const paper = dress();

// start: tell the window we are here, get the data, then draw. draw() runs again whenever something it depends on changes.
export async function start(draw) {
  if (bridge) { take(await bridge.hello()); bridge.on((what, v) => { if (what === 'state') take(v); else if (what === 'wake') refresh().catch(() => { }); else if (what === 'extra') extras.find(x => x.id === v)?.run(); else if (what === 'app') openApp(); else tell(what, v); }); }
  fit(); let ready = false;
  const load = async () => { try { await refresh(); if (!ready) { ready = true; await document.fonts.ready; await draw('first'); requestAnimationFrame(() => root.classList.remove('loading')); setTimeout(() => root.classList.remove('loading'), 200); } } catch (e) { if (!served) throw e; setTimeout(load, 2500); } };
  await load(); on('data', () => ready && draw('data')); on('size', () => draw('size')); on('settings', k => draw('settings', k));
  if (served) { const es = new EventSource(base + 'api/events'); let t; const go = () => { clearTimeout(t); t = setTimeout(() => refresh().catch(() => { }), 250); }; es.addEventListener('changed', go); es.addEventListener('message', go); }
  setInterval(() => { if (today() !== had || w.settings.when === 'hour') refresh().catch(() => { }); }, 6e4);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { theme(w.data.settings); draw('theme'); });
}
