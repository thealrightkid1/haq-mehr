// stage.js: loads one world at a time, keeps it moving, and stays standing when a world falls over.
import { hash, clamp } from './ui.js';
import { hexRgb } from './palettes.js';
import { Press } from './press.js';

export const WORLDS = [['spiral', 'Spiral'], ['garden', 'Garden'], ['sky', 'Sky'], ['reef', 'Reef'], ['city', 'City'], ['mehndi', 'Mehndi'], ['brain', 'Brain'], ['wall', 'Wall']];
const mods = new Map(), DAY = 864e5;
export function loadWorld(id) { if (!mods.has(id)) mods.set(id, import(`./worlds/${id}.js`).then(m => { if (typeof m.default?.create !== 'function') throw new Error('not a world'); return m.default; }).catch(e => { mods.delete(id); throw e; })); return mods.get(id); }
export const defaults = W => Object.fromEntries((W?.options || []).map(o => [o.key, o.default]));

/** notes from the app -> what a world draws */
export function toItems(memories) {
  const now = Date.now(), span = Math.max(60, ...memories.map(m => (now - new Date(m.created)) / DAY || 0));
  return memories.map(m => ({ id: m.id, title: m.title || '', text: m.text || '', type: m.type, project: m.project || '', created: m.created, updated: m.updated || m.created, seed: hash(m.id), age: clamp(((now - new Date(m.created)) / DAY || 0) / span) }));
}
const freeGL = cv => { try { const gl = cv.getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* a 2d canvas */ } };

export class Stage {
  constructor(host, on) {
    this.host = host; this.on = on; this.items = []; this.boards = []; this.opts = {}; this.t = 0; this.pointer = { x: 0, y: 0, down: false, inside: false }; this.print = 'clean'; this.grain = .4; this.scale = null; this.until = 0; this.slow = [];
    this.auto = !new URLSearchParams(location.search).has('steady');
    this.view = document.createElement('canvas'); this.view.className = 'pressed'; this.view.hidden = true; host.append(this.view);
    new ResizeObserver(() => this.size()).observe(host);
    const xy = e => { const r = host.getBoundingClientRect(); this.pointer.x = e.clientX - r.left; this.pointer.y = e.clientY - r.top; };
    host.addEventListener('pointermove', e => { xy(e); this.pointer.inside = true; this.look = true; this.wake(); });
    host.addEventListener('pointerleave', () => { this.pointer.inside = false; this.look = true; this.wake(); });
    host.addEventListener('pointerdown', e => { if (e.button) return; xy(e); this.pointer.down = true; this.pointer.inside = true; this.from = [e.clientX, e.clientY, performance.now()]; this.wake(); });
    addEventListener('pointerup', e => { if (!this.pointer.down) return; this.pointer.down = false; const f = this.from; if (f && Math.hypot(e.clientX - f[0], e.clientY - f[1]) < (e.pointerType === 'touch' ? 10 : 6) && performance.now() - f[2] < 700 && host.contains(e.target)) { const it = this.safe(w => w.hit(this.pointer.x, this.pointer.y)); this.on.pick(it || null); } if (e.pointerType === 'touch') { this.pointer.inside = false; this.look = true; } });
    host.addEventListener('wheel', () => this.wake(), { passive: true }); document.addEventListener('visibilitychange', () => this.wake());
    this.last = 0; requestAnimationFrame(this.loop = this.loop.bind(this));
  }
  wake(ms = 2600) { this.until = Math.max(this.until, performance.now() + ms); }
  safe(fn, quiet) { if (!this.world) return null; try { return fn(this.world); } catch (e) { if (!quiet) this.fell(e); return null; } }

  async show(id, { palette, options, reduced, name }) {
    const turn = this.turn = (this.turn || 0) + 1; Object.assign(this, { palette, reduced, name }); this.id = id; this.on.loading(id); let W;
    try { W = await loadWorld(id); } catch (e) { if (turn === this.turn) { console.warn(`world ${id}:`, e.message); this.drop(); this.on.failed(id, 'missing'); } return; }
    if (turn !== this.turn) return; this.drop();
    await new Promise(r => { setTimeout(r, 90); requestAnimationFrame(() => requestAnimationFrame(r)); }); if (turn !== this.turn) return;   // let the loading line paint: building a world can block for a second
    const cv = this.cv = document.createElement('canvas'); cv.className = 'world'; this.host.prepend(cv);
    cv.addEventListener('webglcontextlost', e => { if (this.cv !== cv) return; e.preventDefault(); const n = this.lost = (this.lost || 0) + 1; this.drop(); if (n < 4) setTimeout(() => this.id === id && this.show(id, { palette: this.palette, options: this.opts, reduced: this.reduced, name }), 900); else this.on.failed(id, 'fell'); });
    this.W = W; this.opts = { ...defaults(W), ...options };
    try { const w = W.create(cv, { palette: this.palette, reduced, name, boards: this.boards }); this.world = w; this.scale = null; this.slow = []; this.size(true); w.setPalette(this.palette); w.setOptions(this.opts); w.setBoards?.(this.boards); w.setData(this.items); this.wake(4000); this.draw(reduced ? 0 : .016); if (this.world) this.on.ready(id, W); }
    catch (e) { this.fell(e); }
  }
  drop() { const w = this.world; this.world = null; try { w?.destroy(); } catch { /* it was leaving anyway */ } if (this.cv) { const cv = this.cv; this.cv = null; cv.remove(); freeGL(cv); } this.view.hidden = true; }
  fell(e) { console.error(`world ${this.id} stopped:`, e); this.drop(); this.on.failed(this.id, 'fell'); }
  size(force) {
    const r = this.host.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (!w || !h) return; const cap = Math.min(window.devicePixelRatio || 1, w * h > 1.5e6 ? 1.25 : 1.75); this.scale ??= cap; const dpr = Math.min(cap, this.scale);
    if (!force && w === this.w && h === this.h && dpr === this.dpr) return; Object.assign(this, { w, h, dpr }); this.safe(x => x.resize(w, h, dpr)); this.wake(); if (this.world && !force) this.draw(0);
  }
  setData(items, boards) { this.items = items; this.boards = boards; this.safe(w => { w.setBoards?.(boards); w.setData(items); }); this.wake(4000); if (this.reduced && this.world) this.draw(0); }
  setPalette(p) { this.palette = p; this.safe(w => w.setPalette(p)); this.wake(); }
  setOptions(o) { this.opts = { ...this.opts, ...o }; this.safe(w => w.setOptions(this.opts)); this.wake(4000); }
  setPrint(print, grain) { this.print = print; this.grain = grain; this.wake(); }
  focus(it) { this.safe(w => w.focus(it)); this.wake(4000); }

  draw(dt) {
    this.t += dt; this.safe(w => w.frame(this.t, dt, this.pointer)); if (!this.world) return; const clean = this.print === 'clean';
    if (!clean) { try { this.press ||= new Press(this.view); this.press.print(this.cv, this.print, { grain: this.grain, ink: hexRgb(this.palette.loud), t: this.reduced ? 0 : this.t, scale: this.dpr }); } catch (e) { console.warn('press:', e.message); this.print = 'clean'; } }
    this.view.hidden = this.print === 'clean';
  }
  loop(now) {
    requestAnimationFrame(this.loop); const gap = now - this.last; if (!this.world || this.paused) { this.last = now; return; }
    if (this.reduced && now > this.until && !this.safe(w => w.busy?.(), true)) { this.last = now; return; }
    if (!document.hasFocus() && gap < 40) return; this.last = now; const dt = Math.min(gap / 1000, .05); this.draw(dt); if (!this.world) return;
    if (this.look || this.reduced === false && now - (this.asked || 0) > 220) { this.look = false; this.asked = now; const p = this.pointer, it = p.inside && !(p.down && Math.hypot(p.x - (this.px || 0), p.y - (this.py || 0)) > 6) ? this.safe(w => w.hit(p.x, p.y)) : null; this.px = p.x; this.py = p.y; this.on.hover(it || null); this.host.style.cursor = this.safe(w => w.cursor?.()) || (it ? 'pointer' : 'default'); }
    // if this computer is struggling, draw fewer pixels before dropping frames
    if (this.auto && document.hasFocus()) { this.slow.push(gap); if (this.slow.length >= 70) { const m = [...this.slow].sort((a, b) => a - b)[35]; this.slow = []; if (m > 23 && this.scale > .7) { this.scale = Math.max(.7, Math.min(this.scale, this.dpr) * .84); this.size(); } } }
  }
}

/** a small still of a world, for the picker */
export async function still(id, { palette, options, items, boards, name }, W0 = 380, H0 = 238) {
  const k = id === 'wall' ? 2.6 : 1.3, w = Math.round(W0 * k), h = Math.round(H0 * k), W = await loadWorld(id), host = document.createElement('div'), cv = document.createElement('canvas'); host.style.cssText = `position:fixed;left:-4000px;top:0;width:${w}px;height:${h}px;pointer-events:none;visibility:hidden`; cv.style.cssText = `width:${w}px;height:${h}px;display:block`; host.append(cv); document.body.append(host); let world;
  try {
    world = W.create(cv, { palette, reduced: false, name, small: true, boards }); world.resize(w, h, 1); world.setPalette(palette); world.setOptions({ ...defaults(W), ...options }); world.setBoards?.(boards); world.setData(items); const ptr = { x: 0, y: 0, down: false, inside: false }; let t = 14;
    for (let i = 0; i < 26; i++) { world.frame(t += .12, .1, ptr); if (i % 6 === 5) await new Promise(r => setTimeout(r, 0)); } if (world.busy?.()) for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 30)); world.frame(t += .1, .1, ptr); } else world.frame(t += .1, .1, ptr);
    const out = document.createElement('canvas'); out.width = W0; out.height = H0; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, W0, H0); return out;
  } finally { try { world?.destroy(); } catch { /* fine */ } freeGL(cv); host.remove(); }
}
