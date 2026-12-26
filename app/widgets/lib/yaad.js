// yaad.js: what every widget page shares. Data, dragging, the tab of controls, the right-click menu and the bridge to its window.
import { byId, SIZES, defaults } from '../catalog.js';
import { wearTile } from './print.js';

const bridge = window.yaadWidget || null, root = document.documentElement;
export const id = root.dataset.widget, spec = byId(id);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.toggle('reduced', reduced); root.classList.add('loading');

export const w = { id, spec, size: spec.size, settings: defaults(spec), onTop: !!spec.onTop, battery: false, awake: true, data: null, today: null };
const ears = {}; export const on = (what, fn) => { (ears[what] ||= []).push(fn); }; const tell = (what, v) => { for (const f of ears[what] || []) f(v); };
export const box = () => ({ w: spec.body[w.size][0], h: spec.body[w.size][1] });
export const $ = s => document.querySelector(s);
export function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

// ------------------------------------------------------------------ talking to the app
const token = document.querySelector('meta[name="home-token"]')?.content || '';
async function answer(r) { const out = await r.json().catch(() => ({})); if (!r.ok || out?.error) throw new Error(out?.error || `Yaad answered ${r.status}.`); return out; }
const reach = () => { throw new Error('I can\'t reach Yaad. Is it still open?'); };
export const get = async path => answer(await fetch('/api/' + path, { cache: 'no-store' }).catch(reach));
export async function post(path, body = {}) {
  const raw = body instanceof Blob;
  return answer(await fetch('/api/' + path, { method: 'POST', headers: { 'X-Home-Token': token, 'Content-Type': raw ? body.type || 'application/octet-stream' : 'application/json' }, body: raw ? body : JSON.stringify(body) }).catch(reach));
}
export const picture = pin => { const s = String(pin?.src || ''); return /^(blob:|data:image\/|\/)/.test(s) ? s : s ? '/media/' + encodeURIComponent(s.replace(/^media\//, '')) : ''; };
export const upload = (file, board = '', name = '') => post(`pin/upload?board=${encodeURIComponent(board)}&name=${encodeURIComponent(name || file.name || 'Dropped image')}`, file);
export const openApp = () => post('app', { action: 'open-home' }).catch(() => { });
export const visit = url => { if (/^https?:\/\//i.test(url || '')) bridge?.open(url); };
export const close = () => bridge?.close();
export const link = pin => /^https?:\/\//i.test(pin?.url || '') ? pin.url : '';
export function setSetting(k, v) { if (w.settings[k] === v) return; w.settings = { ...w.settings, [k]: v }; bridge?.settings({ [k]: v }); tell('settings', k); }

// ------------------------------------------------------------------ data
const list = x => Array.isArray(x) ? x : [];
const DAY = 864e5, midnight = () => new Date().toDateString();
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const when = m => +new Date(m.created || m.updated || 0) || 0;
let had = '', print = '';
export async function refresh() {
  const [d, t] = await Promise.all([get('data'), get('today').catch(() => ({}))]);
  const same = JSON.stringify([d, t, midnight()]); if (same === print) return; print = same; had = midnight();
  w.data = { name: d.name || '', settings: d.settings || {}, memories: list(d.memories), boards: list(d.boards), pins: list(d.boards).flatMap(b => list(b.pins).map(p => ({ ...p, board: p.board || b.board }))) };
  w.today = { memory: t.memory || null, pin: t.pin || null, palette: list(t.palette).filter(x => /^#[0-9a-f]{6}$/i.test(x)), husband: typeof t.husband === 'string' ? t.husband : t.husband?.text || '' };
  tell('data');
}
export const recent = days => { const t = Date.now() - days * DAY; return w.data.memories.filter(m => m.by !== 'husband' && when(m) > t).sort((a, b) => when(b) - when(a)); };
const KIND = { 'how-i-work': 'How you work', like: 'You like', dislike: 'You dislike', idea: 'Your idea', history: 'Your history', decision: 'You decided', lesson: 'You learned', person: 'Someone you know', fact: 'A fact', reference: 'A reference' };
export const TYPES = Object.keys(KIND), kind = t => KIND[t] || 'Kept';
export function ago(m) { const t = when(m); if (!t) return ''; const d = Math.round((new Date(midnight()) - new Date(new Date(t).toDateString())) / DAY); return d < 1 ? 'today' : d < 2 ? 'yesterday' : new Date(t).toLocaleDateString('en-GB', d < 7 ? { weekday: 'long' } : d > 330 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }); }
/** which of n things to show now: steady for the day (or hour), and one further for every click */
export const turn = (n, extra = 0) => { if (!n) return 0; const c = w.settings.when === 'click' ? 0 : w.settings.when === 'hour' ? Math.floor(Date.now() / 36e5) : Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY); return (((hash(id) % 97) + c * 7 + extra) % n + n) % n; };

// ------------------------------------------------------------------ the window around the page
const field = t => t.closest?.('input, textarea, select, .tab, [data-still]');
let press = null, moved = false, through = false;
addEventListener('pointerdown', e => { root.classList.remove('show'); if (e.button === 0 && !field(e.target)) { press = { x: e.screenX, y: e.screenY, id: e.pointerId }; moved = false; } }, true);
addEventListener('pointermove', e => {
  if (press && !e.buttons) return drop();
  if (press && !moved && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { moved = true; root.classList.add('moving'); try { root.setPointerCapture(press.id); } catch { /* already gone */ } bridge?.drag(true); }
}, true);
const drop = () => { if (moved) { bridge?.drag(false); root.classList.remove('moving'); setTimeout(() => { moved = false; }); } press = null; };
addEventListener('pointerup', drop, true); addEventListener('pointercancel', drop, true); addEventListener('blur', drop);
addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
// Empty desktop around the object stays the desktop: clicks there go to whatever is underneath.
const outside = t => !t || t === root || t === document.body || t.hasAttribute('data-hollow');
if (bridge) addEventListener('mousemove', e => { if (press) return; const out = outside(document.elementFromPoint(e.clientX, e.clientY)); if (out !== through) bridge.through(through = out); }, { passive: true });

const choices = { boards: () => [['', 'All boards'], ...w.data.boards.filter(b => b.pins?.length).map(b => [b.board, b.board])], types: () => [['', 'Anything'], ...TYPES.filter(t => w.data.memories.some(m => m.type === t)).map(t => [t, KIND[t]])] };
export const extras = [];                                 // a widget can add its own lines to the menu: {id, label, run, when?}
function menu(at) { bridge?.menu({ ...(at || {}), values: Object.fromEntries(spec.settings.filter(s => s.from).map(s => [s.key, w.data ? choices[s.from]() : []])), extras: extras.filter(x => !x.when || x.when()).map(x => [x.id, x.label]) }); }
addEventListener('contextmenu', e => { if (e.target.closest?.('textarea, input')) return; e.preventDefault(); menu(); });
addEventListener('keydown', e => {
  const cmd = e.ctrlKey || e.metaKey, step = e.shiftKey ? 1 : 10, dir = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (cmd && e.key === ',') { e.preventDefault(); menu({ x: innerWidth / 2 | 0, y: innerHeight / 2 | 0 }); }
  else if (cmd && dir && !e.target.closest?.('textarea, input, select')) { e.preventDefault(); bridge?.nudge(...dir); }
});
// dropping something on a widget must never make its window open the file
addEventListener('dragover', e => { e.preventDefault(); }); addEventListener('drop', e => e.preventDefault());

const ICON = { top: 'M7 1v7M3.5 1h7M4 8h6l1.5 2h-9zM7 10v4', menu: 'M1 4h12M1 10h12M9 2v4M4.500 8v4', close: 'M2 2l10 10M12 2L2 12' };
function tab() {
  const bar = el('div', 'tab'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', spec.name + ' widget');
  const add = (key, label, run) => { const b = el('button'); b.type = 'button'; b.dataset.key = key; b.title = label; b.setAttribute('aria-label', label); if (ICON[key]) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 14 14'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[key]); s.append(p); b.append(s); } b.addEventListener('click', run); bar.append(b); return b; };
  add('size', 'Size', () => { const k = SIZES.map(s => s[0]).filter(s => spec.body[s]), next = k[(k.indexOf(w.size) + 1) % k.length]; bridge ? bridge.size(next) : take({ size: next }); });
  add('top', 'Keep on top', () => { bridge?.top(!w.onTop); });
  add('menu', 'Settings', e => { const r = e.currentTarget.getBoundingClientRect(); menu({ x: r.left | 0, y: r.bottom + 3 | 0 }); });
  add('close', spec.closeLabel || 'Close', close); $('.object').append(bar);
}
function fit() {
  const b = box(); root.dataset.size = w.size; root.style.setProperty('--w', b.w + 'px'); root.style.setProperty('--h', b.h + 'px');
  const s = $('.tab [data-key=size]'), t = $('.tab [data-key=top]'); if (!s) return;
  s.textContent = w.size.toUpperCase(); s.title = `Size: ${SIZES.find(x => x[0] === w.size)[1].toLowerCase()}`; s.setAttribute('aria-label', s.title); t.setAttribute('aria-pressed', w.onTop);
}
function take(s) {
  const size = s.size && s.size !== w.size && spec.body[s.size], set = s.settings && JSON.stringify({ ...w.settings, ...s.settings }) !== JSON.stringify(w.settings);
  if (s.settings) w.settings = { ...w.settings, ...s.settings }; if (size) w.size = s.size; if ('onTop' in s) w.onTop = !!s.onTop; if ('battery' in s) w.battery = !!s.battery; if ('awake' in s) w.awake = !!s.awake; fit();
  if (size) tell('size'); if (set) tell('settings'); tell('power');
}

/** tell the window we are here, get the data, then draw. draw(why) runs again whenever something it depends on changes. */
export async function start(draw) {
  tab(); fit();
  bridge?.on((what, v) => { if (what === 'state') take(v); else if (what === 'extra') extras.find(x => x.id === v)?.run(); else tell(what, v); });
  if (bridge) take(await bridge.hello());
  root.style.setProperty('--wear', `url(${await wearTile()})`);
  await Promise.all(['900 20px Archivo', '500 20px Archivo', '500 12px "Martian Mono"'].map(f => document.fonts.load(f))).catch(() => { });
  let ready = false, again = 0, busy = Promise.resolve(); const redraw = why => { busy = busy.then(() => draw(why)).catch(e => console.error(e)); return busy; };
  const load = async () => { try { await refresh(); } catch { again = setTimeout(load, 2500); return; } if (!ready) { ready = true; await redraw('first'); root.classList.remove('loading'); window.ready = true; } };
  on('data', () => ready && redraw('data')); on('size', () => ready && redraw('size')); on('settings', k => ready && redraw('settings', k));
  await load();
  let t; const soon = () => { clearTimeout(t); t = setTimeout(() => refresh().catch(() => { }), 250); };
  // A browser allows six open connections to one address, and seven widgets would use them all up. So the window manager listens once for everybody.
  if (bridge) on('changed', soon); else new EventSource('/api/events').addEventListener('changed', soon);
  let hour = new Date().getHours(); setInterval(() => { const h = new Date().getHours(); if (midnight() !== had) soon(); if (h !== hour) { hour = h; if (w.settings.when === 'hour') redraw('hour'); } }, 6e4);
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => redraw('size'), { once: true });
}
