// lib-b.js: what mehndi, brain and reef share. Seeded chance, a cone that presses and lifts, colour, paper, and the seating plan.
export const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];
export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => 1 - (1 - clamp(t)) ** 3;
export const rng = s => { s = (s >>> 0) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const mixSeed = (a, b) => { let h = Math.imul((a ^ b * 0x9E3779B1) >>> 0, 0x85EBCA6B); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); return (h ^ h >>> 16) >>> 0; };
export const typeIndex = t => { const i = TYPES.indexOf(t); return i < 0 ? 8 : i; };

// ---------- colour, as [r,g,b] 0..255
export const rgb = h => { h = String(h || '#888').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mix = (a, b, t) => [0, 1, 2].map(i => Math.sqrt(lerp(a[i] * a[i], b[i] * b[i], t)));
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const lum = c => (.2126 * (c[0] / 255) ** 2.2 + .7152 * (c[1] / 255) ** 2.2 + .0722 * (c[2] / 255) ** 2.2);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** the same colour pushed towards the ink until it shows on the ground */
export const shown = (c, ground, ink, want = 3) => { let o = c; for (let i = 0; i < 12 && contrast(o, ground) < want; i++) o = mix(c, ink, (i + 1) / 12); return o; };
export const readPalette = p => { const ground = rgb(p.ground), ink = rgb(p.ink), dark = lum(ground) < lum(ink), t = TYPES.map(k => shown(rgb(p.types?.[k] || p.ink), ground, ink, dark ? 3 : 2.2)); return { ground, ink, dark, types: t }; };

export const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const freeCanvas = c => { if (c) c.width = c.height = 0; };

// ---------- the cone: a line with a beginning, a pressure and an end, added to a path as one outline
export function strokeInto(path, P, w, a = .2, b = .2, ox = 0, oy = 0, from = 0) {
  const n = P.length >> 1; if (n < 2) return;
  const L = new Array(n * 2), R = new Array(n * 2);
  for (let i = 0; i < n; i++) {
    const i0 = i ? i - 1 : 0, i1 = i < n - 1 ? i + 1 : i; let dx = P[i1 * 2] - P[i0 * 2], dy = P[i1 * 2 + 1] - P[i0 * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const t = i / (n - 1), press = 1 + .16 * Math.sin(t * 7 + from) + .07 * Math.sin(t * 19 + from * 3);
    const k = w * .5 * press * (a ? Math.min(1, .28 + t / a) : 1) * (b ? Math.min(1, .12 + (1 - t) / b) : 1), x = P[i * 2] + ox, y = P[i * 2 + 1] + oy;
    L[i * 2] = x - dy * k; L[i * 2 + 1] = y + dx * k; R[i * 2] = x + dy * k; R[i * 2 + 1] = y - dx * k;
  }
  path.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) path.lineTo(L[i * 2], L[i * 2 + 1]);
  for (let i = n - 1; i >= 0; i--) path.lineTo(R[i * 2], R[i * 2 + 1]); path.closePath();
}
/** the same outline, thick at one end and thin at the other: branches, nerves, tentacles */
export function taperInto(path, P, w0, w1) {
  const n = P.length >> 1; if (n < 2) return; const R = [];
  for (let i = 0; i < n; i++) { const i0 = i ? i - 1 : 0, i1 = i < n - 1 ? i + 1 : i; let dx = P[i1 * 2] - P[i0 * 2], dy = P[i1 * 2 + 1] - P[i0 * 2 + 1]; const l = Math.hypot(dx, dy) || 1, k = (w0 + (w1 - w0) * i / (n - 1)) * .5 / l; dx *= k; dy *= k; const x = P[i * 2], y = P[i * 2 + 1]; if (i) path.lineTo(x - dy, y + dx); else path.moveTo(x - dy, y + dx); R.push(x + dy, y - dx); }
  for (let i = R.length - 2; i >= 0; i -= 2) path.lineTo(R[i], R[i + 1]); path.closePath();
}
export const dotInto = (path, x, y, r) => { path.moveTo(x + r, y); path.arc(x, y, r, TAU, 0, true); path.closePath(); };

// ---------- curves, as flat [x,y,x,y]
export const bez = (x0, y0, x1, y1, x2, y2, x3, y3, n = 16) => { const P = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; P.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3); } return P; };
export const arc = (x, y, r, a0, a1, n = 0) => { n = n || Math.max(4, Math.ceil(Math.abs(a1 - a0) * 4)); const P = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } return P; };
export const spiral = (x, y, r0, r1, a0, turns, pow = 1, n = 0) => { n = n || Math.max(8, Math.ceil(Math.abs(turns) * 22)); const P = []; for (let i = 0; i <= n; i++) { const t = i / n, r = lerp(r0, r1, t ** pow), a = a0 + turns * TAU * t; P.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } return P; };
export const cut = (P, t) => { const n = (P.length >> 1) - 1, k = clamp(t) * n, i = Math.floor(k), Q = P.slice(0, (i + 1) * 2); if (i < n) { const f = k - i; Q.push(lerp(P[i * 2], P[i * 2 + 2], f), lerp(P[i * 2 + 1], P[i * 2 + 3], f)); } return Q; };

/** a closed soft line through points */
export const loop = (pts, k = 8) => { const n = pts.length, P = []; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; P.push(.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)); } } return P; };
export const inside = (P, x, y) => { let o = false; for (let i = 0, n = P.length, j = n - 2; i < n; j = i, i += 2) if ((P[i + 1] > y) !== (P[j + 1] > y) && x < (P[j] - P[i]) * (y - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) o = !o; return o; };
/** a branching thing that reaches for every point it is given (space colonisation). Returns {X, Y, up, w}: positions, parent index, thickness */
export function branch(roots, goals, step, reach, near) {
  const X = [], Y = [], up = [], m = goals.length, gi = new Int32Array(m).fill(-1), gd = new Float32Array(m).fill(1e9), live = new Uint8Array(m).fill(1), kids = new Map();
  const add = (x, y, p) => { const i = X.length; X.push(x); Y.push(y); up.push(p); for (let j = 0; j < m; j++) if (live[j]) { const d = Math.hypot(goals[j][0] - x, goals[j][1] - y); if (d < near) live[j] = 0; else if (d < gd[j]) { gd[j] = d; gi[j] = i; } } return i; };
  for (const r of roots) { let p = -1; for (const q of r) p = add(q[0], q[1], p); }
  for (let it = 0; it < 400; it++) { const G = new Map(); let far = 0; for (let j = 0; j < m; j++) if (live[j]) { far++; if (gd[j] > reach && it > 3) continue; const g = G.get(gi[j]) || [0, 0], i = gi[j]; g[0] += (goals[j][0] - X[i]) / gd[j]; g[1] += (goals[j][1] - Y[i]) / gd[j]; G.set(i, g); } if (!far || !G.size) break; let grew = false; for (const [i, g] of G) { const l = Math.hypot(g[0], g[1]); if (l < .05) continue; const p = up[i]; let dx = g[0] / l, dy = g[1] / l; if (p >= 0) { dx = dx * .72 + (X[i] - X[p]) / step * .28; dy = dy * .72 + (Y[i] - Y[p]) / step * .28; } const k = step / (Math.hypot(dx, dy) || 1), nx = X[i] + dx * k, ny = Y[i] + dy * k, C = kids.get(i) || []; if (C.some(q => Math.hypot(X[q] - nx, Y[q] - ny) < step * .55)) { for (let j = 0; j < m; j++) if (live[j] && gi[j] === i) live[j] = 0; grew = true; continue; } C.push(add(nx, ny, i)); kids.set(i, C); grew = true; } if (!grew || X.length > 5200) break; }
  const w = new Float32Array(X.length); for (let i = X.length - 1; i >= 0; i--) { w[i] = w[i] ? w[i] ** (1 / 2.3) : 1; if (up[i] >= 0) w[up[i]] += w[i] ** 2.3; } return { X, Y, up, w };
}
/** any first k of these points are spread evenly, so seats can be opened a few at a time */
export function spread(cands, n, seed = 3) { const m = cands.length, d = new Float32Array(m).fill(1e9), S = []; let k = seed % m; for (let s = 0; s < Math.min(n, m); s++) { const p = cands[k]; S.push(p); let b = -1; for (let i = 0; i < m; i++) { const q = (cands[i][0] - p[0]) ** 2 + (cands[i][1] - p[1]) ** 2; if (q < d[i]) d[i] = q; if (d[i] > b) { b = d[i]; k = i; } } } return S; }

// ---------- smooth noise
export function noise2(seed) {
  const r = rng(seed), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = r() * 2 - 1;
  const h = (x, y) => T[(Math.imul(x, 73) + Math.imul(y, 1619)) & 4095];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
}
/** folds, like the ones on a brain or a brain coral: waves of one length from every direction */
export function folds(seed, waves = 13) { const r = rng(seed), W = []; for (let i = 0; i < waves; i++) { const a = (i + r()) / waves * PI, k = .9 + r() * .2; W.push(Math.cos(a) * k, Math.sin(a) * k, r() * TAU); } const s = Math.sqrt(2 / waves); return (x, y) => { let v = 0; for (let i = 0; i < W.length; i += 3) v += Math.cos(x * W[i] + y * W[i + 1] + W[i + 2]); return v * s; }; }

// ---------- paper: photocopy grain, a few scratches, one crease. Baked once per size.
let grainTile = null;
export function grain() {
  if (grainTile?.width) return grainTile; const c = makeCanvas(256, 256), g = c.getContext('2d'), d = g.createImageData(256, 256), r = rng(77);
  for (let i = 0; i < 65536; i++) { const v = r(), k = v > .5 ? 255 : 0; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = k; d.data[i * 4 + 3] = Math.abs(v - .5) ** 2 * 4 * 46; if (r() > .9992) d.data[i * 4 + 3] = 150; }
  g.putImageData(d, 0, 0); return grainTile = c;
}
export function paper(g, W, H, dpr, C, { amount = 1, scratches = true, seed = 5 } = {}) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = (C.dark ? .34 : .4) * amount; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W * dpr, H * dpr); g.restore();
  if (!scratches) return; const r = rng(seed), k = Math.min(1, Math.hypot(W, H) / 1400); g.save(); g.lineWidth = .6; g.strokeStyle = css(C.ink, .11 * amount);
  for (let i = 0; i < 9 * k + 1; i++) { let x = r() * W, y = r() * H; const a = 1.2 + r() * .5, l = (30 + r() * 190) * k, q = (r() - .5) * .3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a + q) * l, y + Math.sin(a + q) * l); g.stroke(); }
  g.restore();
}

// ---------- seats: who sits where. Oldest first, so a new memory never moves an old one, whatever order the list comes in.
export const byAge = items => [...items].sort((a, b) => (String(a.created) < String(b.created) ? -1 : String(a.created) > String(b.created) ? 1 : 0) || a.seed - b.seed || (a.id < b.id ? -1 : 1));
export const TIERS = [6, 14, 34, 80, 180, 380, 720, 1300, 2200];
export const tierOf = (n, was = -1) => { let i = TIERS.findIndex(x => n <= x); if (i < 0) i = TIERS.length - 1; return was > i && n > TIERS[was - 1] * .8 ? was : i; };

/** The part every world here shares: options, arrivals, one baked picture, hover and focus. A world fills in plan(), bake(), item() and live(). */
export class World {
  constructor(canvas, ctx, defaults) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.C = readPalette(ctx.palette); this.reduced = !!ctx.reduced; this.name = ctx.name || ''; this.opt = { ...defaults };
    this.items = []; this.seat = new Map(); this.W = this.H = 0; this.dpr = 1; this.t = 0; this.dirty = 'plan'; this.layer = null; this.old = null; this.hover = null; this.focused = null; this.hv = new Map(); this.arrive = new Map(); this.started = false; this.dead = false;
  }
  setData(items) {
    if (this.dead) return; const had = this.seat, ids = new Set(items.map(i => i.id)); let gone = false;
    for (const id of had.keys()) if (!ids.has(id)) { had.delete(id); this.arrive.delete(id); gone = true; }
    const fresh = items.filter(i => !had.has(i.id)); this.items = byAge(items); this.byId = new Map(items.map(i => [i.id, i]));
    if (this.focused) this.focused = this.byId.get(this.focused.id) || null; this.hover = null;
    if (this.started && this.W && !gone && fresh.length && fresh.length <= 12 && this.dirty !== 'plan') { if (this.admit(byAge(fresh))) { for (const i of fresh) this.arrive.set(i.id, null); return; } for (const i of fresh) this.arrive.set(i.id, null); }
    this.dirty = 'plan';
  }
  admit() { return false; }
  setOptions(o) { const was = this.opt; this.opt = { ...was, ...o }; const k = Object.keys(this.opt).filter(k => was[k] !== this.opt[k]); if (k.length) this.changed(k, was); }
  changed() { this.dirty = 'plan'; }
  setPalette(p) { this.C = readPalette(p); if (this.dirty !== 'plan') this.dirty = 'bake'; }
  resize(w, h, dpr = 1) { dpr = Math.min(2, Math.max(1, dpr)); w = Math.max(1, w); h = Math.max(1, h); if (w === this.W && h === this.H && dpr === this.dpr) return; this.W = w; this.H = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.dirty = 'plan'; freeCanvas(this.old); this.old = null; }
  ready(t, dt) {
    if (!this.dirty) return; const again = this.started && this.layer && this.layer.width === this.cv.width && this.layer.height === this.cv.height;
    if (again) { freeCanvas(this.old); this.old = makeCanvas(this.cv.width, this.cv.height); this.old.getContext('2d').drawImage(this.cv, 0, 0); this.oldT = t; }
    if (this.dirty === 'plan') { this.plan(); }
    this.dirty = ''; this.layer ||= makeCanvas(this.cv.width, this.cv.height); if (this.layer.width !== this.cv.width || this.layer.height !== this.cv.height) { this.layer.width = this.cv.width; this.layer.height = this.cv.height; }
    const g = this.layer.getContext('2d'); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.W, this.H); this.bake(g); this.started = true;
  }
  /** 0..1 for a memory on its way in, 1 once it lives here */
  grown(id, t, dt, len = .9) { if (!this.arrive.has(id)) return 1; let b = this.arrive.get(id); if (b === null || t < b) this.arrive.set(id, b = t); if (!dt) return 1; return clamp((t - b) / len); }
  /** hover and focus ease, per memory, frame-rate free */
  warm(dt) { const want = new Map(); if (this.hover) want.set(this.hover.id, 1); if (this.focused) want.set(this.focused.id, 1); for (const id of want.keys()) if (!this.hv.has(id)) this.hv.set(id, 0); for (const [id, v] of this.hv) { const to = want.get(id) || 0, n = dt ? v + (to - v) * (1 - Math.exp(-dt * 11)) : to; if (n < .01 && !to) this.hv.delete(id); else this.hv.set(id, n); } return this.hv; }
  frame(t, dt, pointer) {
    if (this.dead || !this.W) return; this.t = t; this.ready(t, dt); const g = this.g; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.hover = pointer?.inside ? this.hit(pointer.x, pointer.y) : null; this.warm(dt); this.live(g, t, dt, pointer);
    if (this.old) { const k = 1 - (t - this.oldT) / .5; if (k <= 0 || k > 1 || !dt) { freeCanvas(this.old); this.old = null; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k * k; g.drawImage(this.old, 0, 0); g.globalAlpha = 1; } }
  }
  /** the baked picture inside one soft circle of light, for a lamp or a glint */
  pool(g, src, x, y, r, a = 1, mode = 'source-over') {
    const d = this.dpr, s = Math.ceil(r * 2 * d); if (!this.pc || this.pc.width !== s) { freeCanvas(this.pc); this.pc = makeCanvas(s, s); } const p = this.pc.getContext('2d'); p.setTransform(1, 0, 0, 1, 0, 0); p.globalCompositeOperation = 'copy'; p.drawImage(src, -Math.round((x - r) * d), -Math.round((y - r) * d)); p.globalCompositeOperation = 'destination-in';
    const q = p.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, '#000'); q.addColorStop(.35, 'rgba(0,0,0,.8)'); q.addColorStop(.7, 'rgba(0,0,0,.24)'); q.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = q; p.fillRect(0, 0, s, s);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = mode; g.drawImage(this.pc, Math.round((x - r) * d), Math.round((y - r) * d)); g.restore();
  }
  focus(item) { this.focused = item && this.byId?.get(item.id) || null; }
  destroy() { this.dead = true; for (const k of ['layer', 'old', 'pc', 'shine']) { freeCanvas(this[k]); this[k] = null; } this.items = []; this.seat.clear(); this.arrive.clear(); this.hv.clear(); this.byId = null; this.free?.(); this.cv.width = this.cv.height = 1; }
}
