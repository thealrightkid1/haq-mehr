// wall.js: her boards as prints. A logarithmic spiral of everything she kept, or piles, or a table; only what is in view is drawn.
// Besides the shared contract it understands setBoards(boards), back(), busy() and cursor(), which the app calls when they exist.
import { hexLch, mix, contrast, isDark } from '../palettes.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const ease = t => 1 - (1 - t) ** 4, hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const NOTES = '\u0000notes', CW = 230, UI_TOP = 64;

export default {
  id: 'wall', name: 'Wall', line: 'Your boards as prints, with your memories as notes between them.',
  options: [
    { key: 'layout', label: 'Laid out', type: 'select', values: [['spiral', 'In a spiral'], ['piles', 'In piles'], ['grid', 'Side by side'], ['colour', 'By colour']], default: 'spiral' },
    { key: 'size', label: 'Print size', type: 'range', min: .6, max: 1.8, step: .05, default: 1 },
    { key: 'air', label: 'Space between', type: 'range', min: 0, max: 1, step: .05, default: .35 },
    { key: 'border', label: 'White border', type: 'toggle', default: false },
    { key: 'notes', label: 'Memories as paper notes', type: 'toggle', default: true },
  ],
  create(canvas, ctx) { return new Wall(canvas, ctx); },
};

class Wall {
  constructor(canvas, ctx) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.pal = ctx.palette; this.reduced = !!ctx.reduced;
    this.opt = { layout: 'spiral', size: 1, air: .35, border: false, notes: true };
    this.boards = ctx.boards || []; this.items = []; this.prints = new Map(); this.order = []; this.blocks = []; this.open = null; this.focused = null;
    this.W = this.H = 1; this.dpr = 1; this.t = 0; this.cam = { x: 0, y: 0, z: 1 }; this.to = null; this.vel = [0, 0]; this.veil = 0; this.hover = null; this.overPile = null; this.dirty = 'fit';
    this.phi = this.phiTo = 0; this.spin = 0; this.coil = null; this.dateA = 0;
    this.thumbs = new Map(); this.bigs = new Map(); this.queue = 0; this.stamp = 0; this.ptrs = new Map(); this.dead = false; this.born = false;
    this.shadow = makeShadow(); this.bind();
  }
  // ---------- contract
  setData(items) { this.items = items; this.touch('data'); }
  setBoards(b) { this.boards = b || []; if (this.open && this.open !== NOTES && !this.boards.some(x => x.board === this.open)) this.open = null; this.touch('data'); }
  setOptions(o) { const was = this.opt; this.opt = { ...was, ...o }; if (was.layout !== this.opt.layout) { this.open = null; this.touch('fit'); } else if (was.size !== this.opt.size || was.air !== this.opt.air) this.touch('fit'); else if (was.notes !== this.opt.notes) { if (this.open === NOTES) this.open = null; this.touch('fit'); } }
  setPalette(p) { this.pal = p; this.light = null; for (const x of this.prints.values()) if (x.item) { this.thumbs.delete(x.id); this.bigs.delete(x.id); x.seen = 0; } }
  resize(w, h, dpr) { const first = this.W < 2, turned = Math.abs(w / h - this.W / this.H) > .15 || this.spiral; this.W = w; this.H = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.light = null; if (first || turned) this.touch('fit'); }
  hit(x, y) { const p = this.pick(x, y); return p && !(this.opt.layout === 'piles' && p.block !== this.open) ? p.ref : null; }
  focus(item) {
    if (!item) { if (this.focused && this.before && !this.moved) this.fly(this.before); this.focused = null; this.before = null; return; }
    let p = this.prints.get(item.id);
    if (!p && this.dirty) { this.want = item; return; }
    if (!p) return;
    if (this.opt.layout === 'piles' && this.open !== p.block) { this.open = p.block; this.arrange('open'); }
    if (!this.focused) this.before = this.to ? { ...this.to } : { ...this.cam };
    this.focused = p; this.moved = false; if (this.spiral) { this.turn(p.th); if (this.reduced) this.phi = this.phiTo; }
    const T = this.spiral ? this.onCoil(p, this.phiTo) : p.to, wide = this.W > 900, x0 = wide ? 40 : 20, x1 = wide ? this.W - 470 : this.W - 20, y0 = wide ? 70 : 60, y1 = wide ? this.H - 60 : this.H * .42;
    const z = Math.min((x1 - x0) / T.w, (y1 - y0) / T.h, (p.item ? 520 : 1400) / T.w);
    this.fly({ z, x: T.x - ((x0 + x1) / 2 - this.W / 2) / z, y: T.y - ((y0 + y1) / 2 - this.H / 2) / z });
  }
  back() { if (this.open) { this.shut(); return true; } return false; }
  busy() { return !!(this.moving || this.to || this.dirty || this.queue || Math.abs(this.spin) > .01 || Math.hypot(...this.vel) > 2 || this.ptrs.size); }
  cursor() { return this.drag?.far ? 'grabbing' : this.overBack || this.overPile || this.hover ? 'pointer' : 'grab'; }
  destroy() { this.dead = true; this.off.forEach(f => f()); this.thumbs.clear(); this.bigs.clear(); this.prints.clear(); }
  get spiral() { return this.opt.layout === 'spiral'; }

  // ---------- what is on the table
  touch(why) { if (this.dirty !== 'fit') this.dirty = why; }
  collect() {
    const keep = new Set(), blocks = [];
    const add = id => { keep.add(id); let p = this.prints.get(id); if (!p) this.prints.set(id, p = { id, seed: hash(id), lift: 0, fresh: true }); return p; };
    for (const b of this.boards) {
      if (!b.pins?.length) continue;
      const list = [...b.pins].sort((a, c) => (a.saved || '') < (c.saved || '') ? -1 : 1).map(pin => {
        const p = add('pin:' + pin.id);
        p.pin = pin; p.block = b.board; p.when = +new Date(pin.saved || 0) || 0; p.ar = clamp((pin.w || 4) / (pin.h || 5), .38, 2.6); p.lch ||= hexLch(/^#[0-9a-f]{6}$/i.test(pin.tone || '') ? pin.tone : '#B9B4AA');
        p.ref = { id: p.id, kind: 'pin', title: pin.title || b.board, text: pin.note || '', type: 'reference', color: pin.tone, pin, board: b.board }; return p;
      });
      blocks.push({ id: b.board, name: b.board, list });
    }
    if (this.opt.notes && this.items.length) {
      const list = [...this.items].sort((a, c) => a.created < c.created ? -1 : 1).map(it => { const p = add(it.id); if (p.item?.text !== it.text || p.item?.type !== it.type) { this.thumbs.delete(p.id); this.bigs.delete(p.id); p.ar = noteShape(it); } p.item = p.ref = it; p.block = NOTES; p.when = +new Date(it.created) || 0; p.lch = hexLch(this.pal.types[it.type] || this.pal.ink); return p; });
      blocks.push({ id: NOTES, name: 'What it knows', list });
    }
    for (const [id, p] of this.prints) if (!keep.has(id)) { this.prints.delete(id); this.thumbs.delete(id); this.bigs.delete(id); if (this.focused === p) this.focused = null; if (this.hover === p) this.hover = null; }
    this.blocks = blocks; this.order = blocks.flatMap(b => b.list);
    if (this.open && !blocks.some(b => b.id === this.open)) this.open = null;
  }
  // a strip of prints wound on r = R·G^(θ/2π): every turn is the same picture, G times smaller
  wind(why) {
    const { size, air } = this.opt, list = [...this.order].sort((a, b) => a.when - b.when || a.seed - b.seed), G = lerp(1.62, 3, clamp((size - .6) / 1.2)), thick = (1 - 1 / G) * lerp(.985, .8, air), b = Math.log(G) / TAU, gap = .012 + air * .07;
    let th = 0; list.forEach((p, i) => { const half = Math.atan(thick * p.ar / 2 / (1 - thick / 2)); th += (i ? half + gap : 0); p.th = th; th += half; p.depth = 0; });
    const last = list.length ? list[list.length - 1].th : 0, was = this.coil, end = !was || Math.abs(this.phiTo - was.last) < .02, phone = this.W < 700;
    const top = phone ? 66 : 54, bottom = phone ? 96 : 34, low = Math.exp(-b * Math.PI), R = Math.min((this.H - top - bottom) / ((1 + thick / 2) * (1 + low)), phone ? this.W * .66 : this.W * .5);
    this.coil = { b, thick, R, last, first: Math.min(last, TAU * .8), cy: top + R * (1 + thick / 2) }; this.strip = list; for (const x of this.blocks) x.label = null;
    if (phone) this.coil.cy = Math.max(this.coil.cy, this.H * .47);
    if (end || why !== 'data') this.phiTo = last; if (!was || this.reduced || !this.born) this.phi = this.phiTo - (this.reduced || was ? 0 : Math.min(2.4, last)); this.box = null;
    for (const p of list) p.goal = { x: 0, y: 0, w: 1, h: 1, r: 0, a: 1, coil: true };
  }
  onCoil(p, phi = this.phi) { const c = this.coil, k = p.th - phi, r = c.R * Math.exp(c.b * k), h = r * c.thick; return { x: Math.sin(k) * r, y: -Math.cos(k) * r, w: h * p.ar, h, r: Math.atan2(Math.sin(k), Math.cos(k)), a: 1 }; }
  turn(th) { const c = this.coil; if (c) this.phiTo = clamp(th, Math.min(c.first, this.focused?.th ?? c.first), c.last); }

  masonry(list, cols, x0, y0, cw, gap) {
    const ys = Array(cols).fill(0);
    for (const p of list) { let c = 0; for (let i = 1; i < cols; i++) if (ys[i] < ys[c] - .5) c = i; const h = cw / p.ar; p.goal = { x: x0 + c * (cw + gap) + cw / 2, y: y0 + ys[c] + h / 2, w: cw, h, r: 0, a: 1 }; ys[c] += h + gap; }
    return { w: cols * (cw + gap) - gap, h: Math.max(...ys, gap) - gap };
  }
  colsFor(list, cw, gap, aspect) { const area = list.reduce((s, p) => s + (cw / p.ar + gap) * (cw + gap), 0); return clamp(Math.round(Math.sqrt(area * aspect) / (cw + gap)), 1, list.length || 1); }
  arrange(why) {
    const { layout, size, air } = this.opt, gap = 6 + air * 60, cw = CW * size, A = clamp(this.W / Math.max(200, this.H - 120), .45, 2.4), blocks = this.blocks;
    let box = { x: 0, y: 0, w: 1, h: 1 }; for (const b of blocks) b.label = null;
    if (layout === 'spiral') this.wind(why);
    else if (layout === 'piles' && !this.open) {
      const n = blocks.length || 1, cellW = CW * (1.24 + air * .7), cellH = CW * (1.62 + air * .6); let cols = 1, best = 0;
      for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), z = Math.min((this.W - 60) / (c * cellW), (this.H - 150) / (r * cellH)); if (z > best * 1.001) { best = z; cols = c; } }
      const rows = Math.ceil(n / cols);
      blocks.forEach((b, i) => {
        const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols, cx = ((i % cols) - (inRow - 1) / 2) * cellW, cy = (r - (rows - 1) / 2) * cellH, N = b.list.length; b.label = { x: cx, y: cy + CW * .74 };
        b.list.forEach((p, j) => { const d = N - 1 - j, s = p.seed, a = (s % 1000) / 1000 - .5, e = ((s >>> 10) % 1000) / 1000 - .5, f = ((s >>> 20) % 1000) / 1000 - .5, area = CW * CW * .92 * clamp(size, .8, 1.15) ** 2, w = Math.min(Math.sqrt(area * p.ar), CW * 1.12), k = d === 0 ? .25 : 1; p.goal = { x: cx + a * 46 * k, y: cy + e * 40 * k, w, h: w / p.ar, r: f * (d === 0 ? .05 : .26), a: d < 7 ? 1 : 0 }; p.depth = d; });
      });
      box = { x: -cols * cellW / 2, y: -rows * cellH / 2, w: cols * cellW, h: rows * cellH, whole: true };
    } else if (layout === 'piles') {
      for (const b of blocks) if (b.id !== this.open) b.list.forEach(p => { const g = p.goal && !p.goal.coil ? p.goal : { x: 1, y: 1, w: 100, h: 100, r: 0 }, q = Math.hypot(g.x, g.y) || 1; p.goal = { ...g, x: g.x + g.x / q * 500, y: g.y + g.y / q * 300, a: 0 }; });
      const b = blocks.find(x => x.id === this.open), cols = Math.max(Math.min(2, b.list.length), this.colsFor(b.list, cw, gap, A)), m = this.masonry(b.list, cols, 0, 0, cw, gap); b.label = { x: 0, y: -26, left: true }; b.list.forEach(p => { p.depth = 0; });
      box = { x: 0, y: -70, w: m.w, h: m.h + 70 };
    } else if (layout === 'grid') {
      const list = blocks.map(b => ({ b, cols: Math.max(1, Math.min(b.list.length, this.colsFor(b.list, cw, gap, 1.1))) })), bg = gap + 90, total = list.reduce((s, { b, cols }) => s + (cols * (cw + gap) + bg) * (b.list.reduce((q, p) => q + cw / p.ar + gap, 0) / cols + 120), 0), rowW = Math.max(Math.sqrt(total * A), ...list.map(l => l.cols * (cw + gap)));
      let x = 0, y = 0, rowH = 0, maxW = 0;
      for (const { b, cols } of list) { const w = cols * (cw + gap) - gap; if (x && x + w > rowW * 1.04) { x = 0; y += rowH + 120 + gap; rowH = 0; } const m = this.masonry(b.list, cols, x, y, cw, gap); b.label = { x, y: y - 24, left: true }; b.list.forEach(p => { p.depth = 0; }); x += w + bg; rowH = Math.max(rowH, m.h); maxW = Math.max(maxW, x - bg); }
      box = { x: 0, y: -70, w: maxW, h: y + rowH + 70 };
    } else {
      const all = [...this.order].sort((a, b) => bucket(a.lch) - bucket(b.lch) || a.lch[2] - b.lch[2] || a.seed - b.seed), cols = this.colsFor(all, cw, gap, A), tall = all.reduce((s, p) => s + cw / p.ar + gap, 0) / cols, stacks = Array.from({ length: cols }, () => []); let i = 0, y = 0;
      for (const p of all) { const h = cw / p.ar + gap; if (i < cols - 1 && y + h * .5 > tall) { i++; y = 0; } stacks[i].push(p); y += h; }
      stacks.forEach((s, c) => { s.sort((a, b) => b.lch[0] - a.lch[0]); const sum = s.reduce((q, p) => q + cw / p.ar + gap, -gap); let yy = (tall - sum) / 2; for (const p of s) { const h = cw / p.ar; p.goal = { x: c * (cw + gap) + cw / 2, y: yy + h / 2, w: cw, h, r: 0, a: 1 }; p.depth = 0; yy += h + gap; } });
      box = { x: 0, y: 0, w: cols * (cw + gap) - gap, h: tall };
    }
    if (layout !== 'spiral') { this.box = box; this.coil = null; }
    const now = this.t, many = this.order.length;
    this.order.forEach((p, i) => {
      const g = p.goal; if (!g) return; const live = g.coil ? this.onCoil(p) : g;
      if (p.fresh) { p.fresh = false; const quiet = !this.born || many > 400 && why !== 'data', soft = this.reduced ? 1 : .94; p.from = { ...live, y: live.y - (this.reduced ? 0 : g.coil ? live.h * .25 : quiet ? 30 : 90), a: 0, w: live.w * soft, h: live.h * soft, r: live.r + (this.reduced || g.coil ? 0 : .1) }; p.t0 = now + (this.born ? 0 : g.coil ? (this.coil.last - p.th) * .045 : Math.min(.7, i * .006)); p.dur = this.born ? .75 : .6; p.to = g; return; }
      if (p.to && (p.to.coil && g.coil || same(p.to, g))) { p.to = g; return; }
      p.from = this.at(p, now); if (this.reduced) p.from = { ...live, a: 0 };
      p.to = g; p.t0 = now + (this.reduced ? 0 : (p.seed % 100) / 100 * .16); p.dur = this.reduced ? .35 : .8;
    });
    if (why !== 'data' || !this.born) this.frameAll(!this.born || this.reduced);
    this.born = this.born || this.order.length > 0; this.moving = true;
  }
  frameAll(jump) {
    this.focused = null; this.before = null;
    if (this.coil) { const c = { x: 0, y: this.H / 2 - this.coil.cy, z: 1 }; if (jump) { this.cam = c; this.to = null; } else this.fly(c); return; }
    const b = this.box, top = this.open || this.opt.layout !== 'piles' ? 108 : UI_TOP, W = this.W - (this.W < 700 ? 28 : 72), H = this.H - top - 76, one = CW * this.opt.size, fit = Math.min(W / b.w, H / b.h, b.whole ? 1.35 : 1.15), z = b.whole ? fit : Math.max(fit, this.W < 700 ? W / (one * 2 + 30) : 118 / one);
    const c = { z, x: b.w * z > W + 1 ? b.x + (this.W / 2 - 36) / z : b.x + b.w / 2, y: b.h * z > H + 1 ? b.y + (this.H / 2 - top + (this.open || this.opt.layout === 'grid' ? 26 : 0)) / z : b.y + b.h / 2 - (top - 76) / 2 / z };
    if (jump) { this.cam = c; this.to = null; } else this.fly(c);
  }
  fly(c) { this.vel = [0, 0]; if (this.reduced) { this.cam = { ...c }; this.to = null; } else this.to = { ...c }; }
  shut() { this.open = null; this.arrange('open'); }
  at(p, t) { const g = p.to.coil && this.coil ? this.onCoil(p) : p.to; if (!p.from) return g; const k = clamp((t - p.t0) / p.dur); if (k >= 1) { p.from = null; return g; } const e = ease(k), f = p.from; return { x: lerp(f.x, g.x, e), y: lerp(f.y, g.y, e), w: lerp(f.w, g.w, e), h: lerp(f.h, g.h, e), r: lerp(f.r, g.r, e), a: lerp(f.a, g.a, clamp(k * 1.8)) }; }

  // ---------- drawing
  frame(t, dt, pointer) {
    if (this.dead) return; const g = this.g, { W, H, dpr } = this; this.t = t; dt = Math.min(dt || .016, .1); this.stamp++;
    if (this.dirty) { const why = this.dirty; this.dirty = null; this.collect(); this.arrange(why); if (this.want) { const w = this.want; this.want = null; this.focus(w); } }
    const c = this.cam; let moving = false;
    if (this.to) { const k = 1 - Math.exp(-dt * 7.5), T = this.to; c.z = Math.exp(lerp(Math.log(c.z), Math.log(T.z), k)); c.x = lerp(c.x, T.x, k); c.y = lerp(c.y, T.y, k); if (Math.abs(c.x - T.x) * c.z < .3 && Math.abs(c.y - T.y) * c.z < .3 && Math.abs(c.z / T.z - 1) < .001) { Object.assign(c, T); this.to = null; } }
    else if (!this.ptrs.size && Math.hypot(...this.vel) > 2) { c.x -= this.vel[0] * dt / c.z; c.y -= this.vel[1] * dt / c.z; const f = Math.exp(-dt * 4.2); this.vel[0] *= f; this.vel[1] *= f; this.hold(); }
    if (this.coil) {
      if (!this.ptrs.size && Math.abs(this.spin) > .01) { this.turn(this.phiTo + this.spin * dt); this.spin *= Math.exp(-dt * 2.6); }
      const d = this.phiTo - this.phi; if (Math.abs(d) > .0004) { this.phi += d * (1 - Math.exp(-dt * (this.drag?.far ? 40 : 6.5))); moving = true; } else this.phi = this.phiTo;
      this.dateA += ((Math.abs(d) > .05 && !this.focused && this.born ? 1 : 0) - this.dateA) * (1 - Math.exp(-dt * 5));
    }
    const over = pointer?.inside && !this.drag?.far ? this.pick(pointer.x, pointer.y) : null, piles = this.opt.layout === 'piles' && !this.open;
    this.hover = piles ? null : over; this.overPile = piles ? over?.block ?? null : null; this.overBack = pointer?.inside && this.backBox && inBox(this.backBox, pointer.x, pointer.y);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = this.table(); g.fillRect(0, 0, W, H);
    this.veil += ((this.focused ? 1 : 0) - this.veil) * (1 - Math.exp(-dt * 8)); if (this.veil < .004) this.veil = 0;
    const later = []; g.imageSmoothingQuality = 'medium';
    for (const p of this.coil ? this.strip : this.order) {
      if (!p.to) continue; if (p.from) moving = true;
      const q = this.at(p, t), want = p === this.hover || (piles && p.block === this.overPile) ? 1 : 0; p.lift += (want - p.lift) * (1 - Math.exp(-dt * 11)); if (Math.abs(want - p.lift) > .01) moving = true; else p.lift = want;
      const w = q.w * c.z, h = q.h * c.z; if (q.a < .01 || h < 1.5) continue;
      const x = (q.x - c.x) * c.z + W / 2, y = (q.y - c.y) * c.z + H / 2, m = Math.hypot(w, h) / 2 + 30; if (x < -m || x > W + m || y < -m || y > H + m) continue;
      if (p === this.focused || p.lift > .01 && !piles) later.push([p, q, x, y, w, h]); else this.print(g, p, q, x, y, w, h, piles);
    }
    for (const l of later) if (l[0] !== this.focused) this.print(g, ...l);
    this.labels(g, piles);
    if (this.veil) { g.globalAlpha = this.veil * .78; g.fillStyle = this.pal.ground; g.fillRect(0, 0, W, H); g.globalAlpha = 1; moving = moving || this.veil < .98; for (const l of later) if (l[0] === this.focused) this.print(g, ...l); }
    this.backPill(g); this.moving = moving; this.trim();
  }
  table() { if (this.light) return this.light; const { W, H } = this, G = this.pal.ground, d = isDark(G), gr = this.g.createRadialGradient(W * .3, H * .1, 0, W * .45, H * .4, Math.hypot(W, H) * .75); gr.addColorStop(0, mix(G, '#FFFFFF', d ? .045 : .35)); gr.addColorStop(1, mix(G, '#000000', d ? .16 : .045)); return this.light = gr; }
  print(g, p, q, x, y, w, h, piles) {
    const L = p.lift, fan = piles ? L * Math.min(p.depth, 6) : 0, s = piles ? 1 : 1 + L * .03; x += piles ? (p.seed % 2 ? 1 : -1) * fan * 7 * this.cam.z : 0; y -= piles ? fan * 1.5 : 0; w *= s; h *= s;
    const r = q.r * (piles ? 1 + L * .5 : 1), a = q.a, turned = Math.abs(r) > .0005; g.globalAlpha = a; if (turned) { g.save(); g.translate(x, y); g.rotate(r); x = 0; y = 0; }
    if (h > 14) { const sx = w * .16, sy = h * .16; g.drawImage(this.shadow, x - w / 2 - sx, y - h / 2 - sy + Math.min(w, h) * .02 * (1 + L * .6), w + sx * 2, h + sy * 2); }
    let bw = 0; if (this.opt.border && !p.item) { bw = Math.min(w, h) * .055; g.fillStyle = '#FDFCF9'; g.fillRect(x - w / 2, y - h / 2, w, h); }
    const iw = w - bw * 2, ih = h - bw * 2, im = h > 9 ? this.image(p, iw) : this.thumbs.get(p.id)?.im, k = im ? this.reduced ? 1 : clamp((this.t - p.seen) / .35) : 0;
    if (k < 1) { g.fillStyle = p.pin?.tone || this.pal.types[p.item?.type] || '#B9B4AA'; g.fillRect(x - iw / 2, y - ih / 2, iw, ih); if (im) this.fading = true; }
    if (im) { g.globalAlpha = a * k; g.drawImage(im, x - iw / 2, y - ih / 2, iw, ih); }
    if (turned) g.restore(); g.globalAlpha = 1;
  }
  labels(g, piles) {
    const c = this.cam, X = x => (x - c.x) * c.z + this.W / 2, Y = y => (y - c.y) * c.z + this.H / 2, F = this.family(); g.textBaseline = 'alphabetic';
    if (this.coil) { // while travelling, say when we are
      if (this.dateA > .02 && !this.veil) { let best = null; for (const p of this.strip) if (!best || Math.abs(p.th - this.phi) < Math.abs(best.th - this.phi)) best = p; if (best?.when) { const s = new Date(best.when).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), x = this.W / 2, y = this.H - (this.W < 700 ? 92 : 40); g.font = `500 15px ${F}`; g.textAlign = 'center'; const w = g.measureText(s).width + 32; g.globalAlpha = this.dateA; g.fillStyle = mix(this.pal.ground, '#FFFFFF', isDark(this.pal.ground) ? .1 : .8); g.beginPath(); g.roundRect(x - w / 2, y - 23, w, 36, 18); g.fill(); g.fillStyle = this.pal.ink; g.fillText(s, x, y); g.globalAlpha = 1; } }
      return;
    }
    for (const b of this.blocks) { const l = b.label; if (!l) continue; const x = X(l.x), y = Y(l.y); if (x < -900 || x > this.W + 50 || y < -40 || y > this.H + 60) continue;
      const k = b.list.length ? clamp((this.t - (b.list[0].t0 || 0)) / .8) : 1; g.globalAlpha = k; g.fillStyle = this.pal.ink;
      if (piles) { const s = clamp(15 * c.z + 2, 13, 17); g.textAlign = 'center'; g.font = `500 ${s}px ${F}`; g.fillText(fitText(g, b.name, CW * 1.35 * c.z), x, y + 10); g.globalAlpha = k * .62; g.font = `400 ${s - 1}px ${F}`; g.fillText(String(b.list.length), x, y + 10 + s * 1.35); }
      else { const s = clamp(34 * c.z, 14, 40); g.textAlign = 'left'; g.font = `500 ${s}px ${F}`; g.fillText(b.name, x, y); const w = g.measureText(b.name).width; g.globalAlpha = k * .55; g.fillText(String(b.list.length), x + w + s * .45, y); }
    }
    g.globalAlpha = 1;
  }
  backPill(g) {
    if (this.opt.layout !== 'piles' || !this.open) { this.backBox = null; return; }
    const F = this.family(), text = 'All boards', x = this.W < 700 ? 14 : 24, y = 58; g.font = `500 14px ${F}`; g.textAlign = 'left'; const w = g.measureText(text).width + 50; this.backBox = { x, y, w, h: 38 };
    const G = this.pal.ground, d = isDark(G); g.fillStyle = mix(G, '#FFFFFF', d ? (this.overBack ? .16 : .1) : (this.overBack ? 1 : .8)); g.beginPath(); g.roundRect(x, y, w, 38, 19); g.fill(); g.strokeStyle = this.pal.ink; g.fillStyle = this.pal.ink; g.lineWidth = 1.6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 20, y + 14); g.lineTo(x + 15, y + 19); g.lineTo(x + 20, y + 24); g.stroke(); g.textBaseline = 'middle'; g.fillText(text, x + 32, y + 19.5); g.textBaseline = 'alphabetic';
  }
  family() { if (!this.font || this.stamp % 60 === 0) this.font = getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'system-ui, sans-serif'; return this.font; }

  // ---------- pictures, small ones first and big ones only when they are looked at
  image(p, w) {
    const big = this.bigs.get(p.id), small = this.thumbs.get(p.id), need = w * this.dpr > 300; if (big?.im) { big.used = this.stamp; if (need) return big.im; } if (small) small.used = this.stamp;
    if (!small) this.load(p, false); else if (need && !big && !this.moving) this.load(p, true);
    return small?.im || big?.im || null;
  }
  async load(p, large) {
    if (this.queue >= 4) return; const store = large ? this.bigs : this.thumbs, px = large ? Math.min(1100, Math.max(700, Math.round(this.W * .5))) : 256, slot = { used: this.stamp }; store.set(p.id, slot); this.queue++;
    try { slot.im = p.item ? drawNote(p.item, p.ar, px, this.pal, this.family()) : await drawPin(p.pin, p.ar, px); if (!p.seen) p.seen = this.t; } catch { slot.bad = true; } finally { this.queue--; }
  }
  trim() { if (this.stamp % 90) return; for (const [m, max] of [[this.thumbs, 420], [this.bigs, 26]]) if (m.size > max) [...m].sort((a, b) => a[1].used - b[1].used).slice(0, m.size - max).forEach(([k, v]) => { if (this.stamp - v.used > 60) { v.im?.close?.(); m.delete(k); } }); }

  // ---------- hands
  pick(x, y) {
    const c = this.cam, wx = (x - this.W / 2) / c.z + c.x, wy = (y - this.H / 2) / c.z + c.y; if (this.backBox && inBox(this.backBox, x, y)) return null; let hit = null;
    const inside = p => { const q = this.at(p, this.t); if (q.a < .5 || q.h * c.z < 6) return false; const dx = wx - q.x, dy = wy - q.y, cs = Math.cos(-q.r), sn = Math.sin(-q.r); return Math.abs(dx * cs - dy * sn) < q.w / 2 && Math.abs(dx * sn + dy * cs) < q.h / 2; };
    if (this.focused?.to && inside(this.focused)) return this.focused;
    for (const p of this.coil ? this.strip : this.order) if (p.to && inside(p)) hit = p;
    return hit;
  }
  zoomAt(x, y, k) {
    if (this.coil) { if (this.focused) { this.focus(null); } this.spin = 0; this.turn(this.phiTo - Math.log(k) / this.coil.b * .42); if (this.reduced) this.phi = this.phiTo; return; }
    const c = this.cam, b = this.box || { w: 1, h: 1 }, min = Math.min(this.W / b.w, this.H / b.h) * .6, z = clamp(c.z * k, min, 5), wx = (x - this.W / 2) / c.z + c.x, wy = (y - this.H / 2) / c.z + c.y; this.to = null; this.vel = [0, 0]; c.z = z; c.x = wx - (x - this.W / 2) / z; c.y = wy - (y - this.H / 2) / z; this.moved = true; this.hold();
  }
  hold() { const b = this.box, c = this.cam; if (!b) return; const mx = this.W * .32 / c.z, my = this.H * .32 / c.z; c.x = clamp(c.x, b.x - mx + Math.min(0, b.w / 2), b.x + b.w + mx); c.y = clamp(c.y, b.y - my, b.y + b.h + my); }
  bind() {
    const cv = this.cv, on = (e, f, o) => { cv.addEventListener(e, f, o); (this.off ||= []).push(() => cv.removeEventListener(e, f, o)); }, xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    on('pointerdown', e => { if (e.button) return; const [x, y] = xy(e); this.ptrs.set(e.pointerId, [x, y]); this.vel = [0, 0]; this.spin = 0; if (this.ptrs.size === 1) this.drag = { x, y, sx: x, sy: y, t: performance.now(), far: false }; else if (this.drag) this.drag.far = true; });
    const move = e => {
      if (!this.ptrs.has(e.pointerId)) return; const [x, y] = xy(e), was = this.ptrs.get(e.pointerId), two = [...this.ptrs.entries()];
      if (two.length === 2) { const o = two.find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(was[0] - o[0], was[1] - o[1]), d1 = Math.hypot(x - o[0], y - o[1]); this.ptrs.set(e.pointerId, [x, y]); if (!this.coil) { this.cam.x -= (x - was[0]) / 2 / this.cam.z; this.cam.y -= (y - was[1]) / 2 / this.cam.z; } if (d0 > 8) this.zoomAt((x + o[0]) / 2, (y + o[1]) / 2, d1 / d0); return; }
      this.ptrs.set(e.pointerId, [x, y]); const d = this.drag; if (!d) return; if (!d.far && Math.hypot(x - d.sx, y - d.sy) > (e.pointerType === 'touch' ? 9 : 5)) { d.far = true; this.to = null; this.moved = true; if (this.coil && this.focused) this.focus(null), this.fly({ x: 0, y: this.H / 2 - this.coil.cy, z: 1 }); }
      if (d.far) {
        const n = performance.now(), k = Math.max(4, n - d.t);
        if (this.coil) { const cx = this.W / 2, cy = this.coil.cy, a0 = Math.atan2(d.y - cy, d.x - cx), a1 = Math.atan2(y - cy, x - cx); let da = a1 - a0; da -= TAU * Math.round(da / TAU); da = clamp(da, -.5, .5); this.turn(this.phiTo - da); this.spin = lerp(this.spin, -da / k * 1000, .4); }
        else { this.cam.x -= (x - d.x) / this.cam.z; this.cam.y -= (y - d.y) / this.cam.z; this.vel = [lerp(this.vel[0], (x - d.x) / k * 1000, .5), lerp(this.vel[1], (y - d.y) / k * 1000, .5)]; this.hold(); } d.t = n;
      } d.x = x; d.y = y;
    };
    const up = e => {
      if (!this.ptrs.delete(e.pointerId)) return; const d = this.drag; if (this.ptrs.size) return; this.drag = null; if (!d) return;
      if (d.far) { if (performance.now() - d.t > 90 || this.reduced) { this.vel = [0, 0]; this.spin = 0; } this.spin = clamp(this.spin, -9, 9); return; }
      if (e.type !== 'pointerup') return;
      if (this.backBox && inBox(this.backBox, d.sx, d.sy)) return this.shut();
      if (this.opt.layout === 'piles' && !this.open) { const p = this.pick(d.sx, d.sy); if (p) { this.open = p.block; this.arrange('open'); } }
    };
    for (const [e, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) { addEventListener(e, f); (this.off ||= []).push(() => removeEventListener(e, f)); }
    on('wheel', e => { e.preventDefault(); const [x, y] = xy(e), wheel = !e.deltaX && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY); if (e.ctrlKey || wheel || this.coil) this.zoomAt(x, y, Math.exp(-clamp(e.deltaY, -160, 160) * (e.ctrlKey ? .011 : .0016))); else { this.to = null; this.moved = true; this.cam.x += e.deltaX / this.cam.z; this.cam.y += e.deltaY / this.cam.z; this.hold(); } }, { passive: false });
  }
}

// ---------- making the prints
const same = (a, b) => !a.coil && !b.coil && Math.abs(a.x - b.x) < .1 && Math.abs(a.y - b.y) < .1 && Math.abs(a.w - b.w) < .1 && a.a === b.a && a.r === b.r;
const inBox = (b, x, y) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
const bucket = ([L, C, h]) => C < .025 ? 100 - L : Math.floor(((h + 340) % 360) / 24);
function fitText(g, s, w) { if (g.measureText(s).width <= w) return s; while (s.length > 3 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; }
function makeShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 264; const g = c.getContext('2d'), off = 1000; g.translate(-off, 0); g.fillStyle = '#000';
  for (const [blur, dy, a, inset] of [[34, 10, .26, 5], [9, 3, .2, 0]]) { g.shadowColor = `rgba(24,16,10,${a})`; g.shadowBlur = blur; g.shadowOffsetX = off; g.shadowOffsetY = dy; g.fillRect(32 + inset, 32, 200 - inset * 2, 200); }
  return c;
}
async function drawPin(pin, ar, px) {
  if (!pin.src) throw 0; const im = new Image(); im.src = pin.src; await im.decode();
  const iw = im.naturalWidth || pin.w, ih = im.naturalHeight || pin.h, w = Math.min(px, Math.max(256, iw)), h = Math.round(w / ar), c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.beginPath(); g.roundRect(0, 0, w, h, w * .014); g.clip(); g.imageSmoothingQuality = 'high';
  const s = Math.max(w / iw, h / ih); g.drawImage(im, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s); return c.transferToImageBitmap();
}
let ruler; const TITLE = 25, BODY = 13.5, PAD = 20, NW = 256;
function wrap(g, text, w) { const out = []; let l = ''; for (const word of text.split(/\s+/)) { const n = l ? l + ' ' + word : word; if (l && g.measureText(n).width > w) { out.push(l); l = word; } else l = n; } if (l) out.push(l); return out; }
function noteLines(g, it, F) { g.font = `600 ${TITLE}px ${F}`; const t = wrap(g, it.title || '', NW - PAD * 2).slice(0, 5); g.font = `400 ${BODY}px ${F}`; const all = wrap(g, it.text || '', NW - PAD * 2), b = all.slice(0, 9); if (all.length > 9) b[8] = b[8].replace(/\W*\w*$/, '') + '…'; return { t, b }; }
function noteShape(it) { ruler ||= document.createElement('canvas').getContext('2d'); const { t, b } = noteLines(ruler, it, 'system-ui, sans-serif'); return NW / Math.max(150, PAD * 2 + t.length * TITLE * 1.12 + 26 + b.length * BODY * 1.42); }
function drawNote(it, ar, px, pal, F) {
  const s = px / NW, H = NW / ar, c = new OffscreenCanvas(px, Math.round(H * s)), g = c.getContext('2d'), bg = pal.types[it.type] || '#B9B4AA', dk = isDark(pal.ground), dark = dk ? pal.ground : pal.ink, light = dk ? pal.ink : '#FFFFFF', ink = contrast(dark, bg) > contrast(light, bg) ? dark : light;
  g.scale(s, s); g.beginPath(); g.roundRect(0, 0, NW, H, 4); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, NW, H); g.fillStyle = ink; g.textBaseline = 'alphabetic'; const { t, b } = noteLines(g, it, F);
  g.font = `600 ${TITLE}px ${F}`; g.letterSpacing = '-0.4px'; t.forEach((l, i) => g.fillText(l, PAD, PAD + TITLE * .8 + i * TITLE * 1.12)); g.letterSpacing = '0px'; g.font = `400 ${BODY}px ${F}`; const y = H - PAD - (b.length - 1) * BODY * 1.42; b.forEach((l, i) => g.fillText(l, PAD, y + i * BODY * 1.42 - 2)); return c.transferToImageBitmap();
}
