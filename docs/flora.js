// flora.js: how to grow a flower. Every petal is one curved surface described by a handful of numbers.
export const GOLDEN = 2.39996323, TAU = Math.PI * 2;

export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (lo, hi) => lo + (hi - lo) * f(); f.n = () => (f() + f() + f() - 1.5) / 1.5; f.pick = a => a[Math.floor(f() * a.length)]; return f;
}
// colour is written as [lightness, chroma, hue] and handed to the light as linear rgb
export function lin(c) {
  const h = c[2] * Math.PI / 180, a = c[1] * Math.cos(h), b = c[1] * Math.sin(h), L = c[0];
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3, k = x => Math.max(0, x);
  return [k(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), k(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), k(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const STRIDE = 40;                                   // numbers per petal
export const PETAL = 0, TUBE = 1, BEAD = 2;
export const SHAPE = { round: 0, point: 1, strap: 2, heart: 3, leaf: 4, spoon: 5, blade: 6 };

export class Bed {                                          // everything planted together
  constructor(seed = 1) { this.fine = []; this.mid = []; this.low = []; this.rand = rng(seed); this.lod = 'fine'; this.now = [0, 1]; }
  put(o) {
    const r = this.rand, c = o.col, w = this.now, ord = lerp(w[0], w[1], o.ord ?? .5), jig = (o.vary ?? .02);
    const tone = r.n() * jig, hue = r.n() * (o.hue ?? 3), C = c.map(x => lin([clamp(x[0] + tone, .02, 1), x[1], x[2] + hue]));
    const m = o.mode || 0, lod = m && this.lod !== 'low' && o.wid < (m === BEAD ? .009 : .012) ? (o.wid < .0062 || this.lod === 'mid' ? 'low' : 'mid') : this.lod;   // nobody counts the corners on a seed
    this[lod].push(
      o.at[0], o.at[1], o.at[2], o.mode || 0,
      o.A[0], o.A[1], o.A[2], o.len,
      o.D[0], o.D[1], o.D[2], o.wid,
      o.open ?? 0, o.curve || 0, o.cup || 0, o.ruffle || 0,
      o.waves || 5, o.roll || 0, SHAPE[o.shape || 'round'], o.vein || 0,
      ...C[0], r(), ...C[1], o.gloss ?? .25, ...C[2], ord,
      o.sway || 0, o.phase || 0, o.shade ?? .5, o.shut ?? .2,
      o.tip || 0, o.sheen ?? .4, o.thin ?? .7, o.flutter ?? .006);
  }
  get count() { return (this.fine.length + this.mid.length + this.low.length) / STRIDE; }
}

// a flower head looks along its axis; petals fan out around it
export function head(at, tilt, yaw, sway = 0, phase = 0) {
  const A = norm([Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)]), u = norm(cross([0, 1, .0001], A)), v = cross(A, u);
  return { at, A, u, v, sway, phase, dir: az => add(add([0, 0, 0], u, Math.cos(az)), v, Math.sin(az)), up: d => add(at, A, d) };
}
export function petal(bed, f, az, o) { bed.put({ at: f.at, A: f.A, D: f.dir(az), sway: f.sway, phase: f.phase, ...o }); }

export const GREEN = {
  rose: [[.3, .06, 150], [.42, .085, 145], [.52, .1, 138]], spring: [[.4, .1, 135], [.55, .14, 130], [.68, .15, 122]],
  silver: [[.42, .05, 160], [.54, .06, 152], [.68, .06, 140]], moss: [[.3, .07, 128], [.45, .1, 122], [.6, .12, 112]],
};

// a bent tube between two points; returns where it is and which way it points at any height
export function stem(bed, a, b, w, bow, col, o = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], chord = Math.hypot(...d), T = norm(d), k = bow || .0001, L = chord * (k / 2) / Math.sin(k / 2);
  let D = norm(cross(cross(T, o.side || [1, 0, .3]), T)); const A = add(add([0, 0, 0], T, Math.cos(k / 2)), D, -Math.sin(k / 2)), D2 = add(add([0, 0, 0], T, Math.sin(k / 2)), D, Math.cos(k / 2));
  const at = u => { const t = k * u, q = L / k; return add(add(a, A, q * Math.sin(t)), D2, q * (1 - Math.cos(t))); };
  bed.put({ mode: TUBE, at: a, A, D: D2, len: L, wid: w, open: 0, curve: k, tip: o.taper ?? .3, col, gloss: .3, sheen: .15, thin: .15, shade: .9, vary: .02, ord: .06, shut: 1, vein: o.ribs ?? 0, flutter: 0, ...o });
  return { at, dir: u => norm(add(at(Math.min(1, u + .02)), at(u - .02), -1)) };
}
export function leaf(bed, at, dir, face, len, wid, col, o = {}) {
  const A = norm(dir), D = norm(add(face, A, -(face[0] * A[0] + face[1] * A[1] + face[2] * A[2]))), N = [-D[0], -D[1], -D[2]];
  bed.put({ at, A, D: N, len, wid, open: o.open ?? .1, curve: o.curve ?? .9, cup: o.cup ?? .7, ruffle: .02, waves: 9, shape: 'leaf', vein: o.vein ?? 8, col, gloss: .55, sheen: .25, thin: .45, shade: .75, vary: .04, hue: 6, ord: .3, shut: .5, flutter: .012, tip: .05, ...o });
}

// ------------------------------------------------------------------ the flowers
const PALETTE = {
  gulab: [[.2, .085, 22], [.4, .165, 25], [.52, .2, 25]], genda: [[.55, .18, 45], [.72, .18, 58], [.85, .165, 78]], nargis: [[.86, .11, 105], [.955, .045, 104], [.985, .02, 100]],
  motia: [[.88, .06, 118], [.965, .018, 108], [.99, .006, 100]], kanwal: [[.96, .03, 80], [.87, .09, 358], [.68, .19, 354]], lala: [[.24, .09, 18], [.55, .225, 28], [.66, .21, 33]], surajmukhi: [[.6, .165, 58], [.78, .178, 78], [.86, .175, 92]],
};
export const FLOWERS = {
  gulab(bed, f, z, c, r) {
    const N = bed.lod === 'fine' ? 46 : 20;
    for (let i = 0; i < N; i++) { const t = i / (N - 1), a = i * GOLDEN + r.n() * .16, cup = lerp(2.5, .8, t ** .55), wid = z * lerp(.11, .5, t ** .72), ring = Math.min(wid / cup, z * .13) * .9 * (1 - t * .5);
      petal(bed, { ...f, at: add(f.up(-z * .07 * t), f.dir(a), ring) }, a, { len: z * lerp(.56, .8, t ** .8) * r.r(.95, 1.05), wid, open: lerp(-.1, .82, t ** 1.25), curve: lerp(-.1, .66, t ** 1.8) + r.n() * .05, cup, roll: lerp(.12, 1.05, t ** 1.2), tip: lerp(.02, .2, t ** 1.6), ruffle: lerp(.004, .02, t), waves: 2.6,
        shape: 'heart', col: [c[0], c[1], c[2]], vein: 13, shade: lerp(.12, .42, t), sheen: .7, thin: .75, gloss: .1, vary: .03, ord: lerp(.95, .35, t), shut: .12 }); }
    for (let i = 0; i < 5; i++) petal(bed, { ...f, at: f.up(-z * .06) }, i * TAU / 5 + .3, { len: z * .55, wid: z * .085, open: 1.75, curve: .9, cup: .8, shape: 'point', col: GREEN.rose, vein: 4, ord: .25, tip: .1, thin: .3 });
    bed.put({ mode: BEAD, at: f.up(-z * .07), A: f.A, D: f.u, len: z * .1, wid: z * .085, col: GREEN.rose, ord: .2, sway: f.sway, phase: f.phase, thin: .1 });
  },
  genda(bed, f, z, c, r) {
    const N = bed.lod === 'fine' ? 190 : 60;
    for (let i = 0; i < N; i++) { const t = (i + .5) / N, s = Math.sqrt(t), g = f.up(z * .26 * (1 - t) ** .7);
      petal(bed, { ...f, at: add(g, f.dir(i * GOLDEN), z * .16 * s) }, i * GOLDEN + r.n() * .12, { len: z * lerp(.16, .46, t ** .7) * r.r(.9, 1.1), wid: z * lerp(.07, .15, s), open: lerp(.12, 1.42, t ** .8), curve: lerp(.35, .6, t), cup: 1.2, roll: -.2, ruffle: .085, waves: 7, shape: 'spoon', col: c, vein: 7, shade: lerp(.45, .3, t), sheen: .35, thin: .8, vary: .06, hue: 7, ord: lerp(.95, .35, t), shut: .1 }); }
    for (let i = 0; i < 9; i++) petal(bed, { ...f, at: f.up(-z * .24) }, i * TAU / 9, { len: z * .36, wid: z * .07, open: .35, curve: .5, cup: 1, shape: 'point', col: GREEN.moss, ord: .22, vein: 3, thin: .2 });
    bed.put({ mode: BEAD, at: f.up(-z * .12), A: f.A, D: f.u, len: z * .15, wid: z * .11, col: GREEN.moss, ord: .2, sway: f.sway, phase: f.phase, thin: .1 });
  },
  nargis(bed, f, z, c, r) {
    for (const k of [0, 1]) for (let i = 0; i < 3; i++) petal(bed, { ...f, at: f.up(-z * .02 * (1 - k)) }, (i + k * .5) * TAU / 3 + r.n() * .06, { len: z * .8, wid: z * .3, open: 1.18 + .08 * k, curve: r.r(.15, .5), cup: .55, roll: r.r(-.1, .35), ruffle: .022, waves: 4, tip: r.r(-.03, .08), shape: 'point', col: c, vein: 11, shade: .62, sheen: .3, thin: .95, gloss: .16, vary: .012, ord: .5 + .12 * k, shut: .06 });
    const cup = [[.7, .17, 62], [.8, .175, 72], [.77, .19, 58]], M = 6;   // the trumpet is six fused petals
    for (let i = 0; i < M; i++) petal(bed, f, i * TAU / M, { len: z * .46, wid: z * .235, open: .16, curve: .5, cup: 1.15, ruffle: .07, waves: 9, roll: -.1, shape: 'strap', col: cup, vein: 9, shade: .35, sheen: .4, thin: .9, vary: .008, hue: 1, tip: .12, ord: .78, shut: .4 });
    for (let i = 0; i < 6; i++) { petal(bed, { ...f, at: f.up(z * .02) }, i * TAU / 6 + .2, { mode: TUBE, len: z * .3, wid: z * .009, open: .12, curve: .1, col: [[.8, .1, 105], [.85, .1, 105], [.88, .1, 105]], ord: .9, tip: .2 });
      const d = f.dir(i * TAU / 6 + .2); bed.put({ mode: BEAD, at: add(f.up(z * .32), d, z * .045), A: f.A, D: d, len: z * .036, wid: z * .013, col: [[.72, .15, 80], [.8, .16, 85], [.85, .15, 88]], ord: .92, sway: f.sway, phase: f.phase }); }
  },
  motia(bed, f, z, c, r) {
    const N = 17; for (let i = 0; i < N; i++) { const t = i / (N - 1);
      petal(bed, { ...f, at: f.up(-z * .04 * t) }, i * GOLDEN + r.n() * .2, { len: z * lerp(.42, .86, t ** .8), wid: z * lerp(.17, .33, t ** .7), open: lerp(.05, 1.22, t ** 1.1), curve: lerp(-.3, .35, t), cup: lerp(2.0, .7, t ** .7), roll: lerp(0, .3, t), ruffle: .012, waves: 3, shape: 'round', col: c, vein: 9, shade: lerp(.55, .7, t), sheen: .3, thin: .9, gloss: .2, vary: .012, ord: lerp(.95, .4, t), shut: .08 }); }
    bed.put({ mode: TUBE, at: f.up(-z * .3), A: f.A, D: f.u, len: z * .3, wid: z * .055, tip: -.3, col: [[.72, .1, 122], [.85, .07, 118], [.94, .03, 112]], ord: .3, sway: f.sway, phase: f.phase });
    for (let i = 0; i < 6; i++) petal(bed, { ...f, at: f.up(-z * .31) }, i * TAU / 6, { len: z * .26, wid: z * .022, open: .35, curve: .3, shape: 'point', col: GREEN.spring, ord: .28, thin: .3 });
  },
  kanwal(bed, f, z, c, r) {
    const rows = bed.lod === 'fine' ? [[9, 1.28, .92, 0], [9, 1.0, .95, .35], [8, .72, .9, .1], [7, .46, .78, .5], [5, .26, .62, .2]] : [[8, 1.2, .92, 0], [7, .8, .9, .3], [5, .4, .7, .1]];
    rows.forEach(([n, open, len, off], k) => { for (let i = 0; i < n; i++) petal(bed, { ...f, at: f.up(-z * .03 + z * .012 * k) }, i * TAU / n + off + r.n() * .07, { len: z * len * r.r(.95, 1.04), wid: z * .245, open: open + r.n() * .05, curve: -.55, cup: 1.25, ruffle: .008, waves: 3, roll: .1, shape: 'point', col: c, vein: 13, shade: .6, sheen: .35, thin: 1, vary: .015, ord: .42 + k * .1, shut: .1, tip: -.02 }); });
    bed.put({ mode: TUBE, at: f.up(z * .02), A: f.A, D: f.u, len: z * .2, wid: z * .085, tip: -.75, col: [[.7, .13, 112], [.78, .14, 108], [.83, .14, 105]], ord: .9, sway: f.sway, phase: f.phase, thin: .4 });
    bed.put({ mode: BEAD, at: f.up(z * .215), A: f.A, D: f.u, len: z * .018, wid: z * .146, col: [[.8, .14, 106], [.84, .14, 104], [.86, .13, 102]], ord: .92, sway: f.sway, phase: f.phase });
    for (let i = 0; i < 14; i++) { const a = i * GOLDEN, d = Math.sqrt((i + .5) / 14) * z * .115; bed.put({ mode: BEAD, at: add(f.up(z * .235), f.dir(a), d), A: f.A, D: f.u, len: z * .012, wid: z * .015, col: [[.55, .11, 118], [.62, .12, 115], [.66, .12, 112]], ord: .95, sway: f.sway, phase: f.phase }); }
    const M = bed.lod === 'fine' ? 70 : 18; for (let i = 0; i < M; i++) { const a = i * GOLDEN, o = r.r(.45, 1.0), L = z * r.r(.24, .36), d = f.dir(a), g = add(f.up(z * .02), d, z * .07), T = add(add([0, 0, 0], f.A, Math.cos(o + .1)), d, Math.sin(o + .1));
      petal(bed, { ...f, at: g }, a, { mode: TUBE, len: L, wid: z * .0055, open: o, curve: .1, col: [[.9, .1, 95], [.9, .12, 92], [.88, .14, 88]], ord: .88, tip: .1 }); bed.put({ mode: BEAD, at: add(g, T, L), A: norm(T), D: f.u, len: z * .034, wid: z * .009, col: [[.78, .165, 78], [.83, .165, 82], [.88, .15, 86]], ord: .94, sway: f.sway, phase: f.phase, vary: .05 }); }
  },
  // the spiral one: every seed turns 137.5 degrees from the last and steps outward by a square root. nothing else is going on
  surajmukhi(bed, f, z, c, r) {
    const fine = bed.lod === 'fine', N = fine ? 520 : 130, R = z * .46, dome = d => z * .1 * (1 - (d / R) ** 2) - z * .035 * Math.exp(-((d / (R * .2)) ** 2));
    for (let i = 0; i < N; i++) { const t = (i + .5) / N, d = R * Math.sqrt(t), a = i * GOLDEN, e = f.dir(a), at = add(f.up(dome(d)), e, d), w = R * (fine ? .062 : .12) * lerp(.72, 1.08, t), A = norm(add(f.A, e, .1 + .55 * t)), young = t < .2, ripe = t > .74;
      bed.put({ mode: BEAD, at, A, D: e, len: w * (young ? 1.7 : ripe ? 2.3 : 1.9), wid: w * .74, col: young ? [[.4, .1, 118], [.55, .13, 112], [.68, .14, 104]] : ripe ? [[.3, .08, 55], [.52, .14, 62], [.78, .17, 80]] : [[.13, .03, 40], [.2, .05, 45], [lerp(.42, .34, t), .085, 55]], gloss: .4, sheen: .5, thin: .1, vary: .02, ord: lerp(.98, .5, t), sway: f.sway, phase: f.phase });
      if (ripe && fine && i % 2) petal(bed, { ...f, at: add(at, A, w * .7) }, a, { len: w * 1.7, wid: w * .5, open: .5, curve: .8, cup: 1.4, shape: 'point', col: [[.6, .15, 65], [.76, .17, 78], [.84, .16, 86]], ord: lerp(.98, .5, t) }); }
    const M = fine ? 55 : 22;   // 55 rays, because of course it is a fibonacci number
    for (let i = 0; i < M; i++) { const k = (i * 21 % M) / M, a = i * GOLDEN; petal(bed, { ...f, at: add(f.up(-z * .015 - z * .03 * k), f.dir(a), R * .93) }, a, { len: z * lerp(.5, .62, k) * r.r(.9, 1.08), wid: z * .1, open: lerp(1.0, 1.42, k) + r.n() * .1, curve: r.r(-.3, .5), cup: 1.1, roll: r.r(-.1, .3), ruffle: .02, waves: 4, tip: r.r(-.05, .12), shape: 'point', col: c, vein: 8, shade: .3, sheen: .4, thin: 1.05, gloss: .12, vary: .025, hue: 4, ord: lerp(.5, .3, k), shut: .06, flutter: .01 }); }
    for (let i = 0; i < (fine ? 26 : 10); i++) petal(bed, { ...f, at: add(f.up(-z * .07), f.dir(i * GOLDEN), R * .8) }, i * GOLDEN, { len: z * .36, wid: z * .085, open: 1.35 + r.n() * .15, curve: .3, cup: .7, shape: 'leaf', col: GREEN.spring, vein: 5, ord: .25, thin: .5 });
    bed.put({ mode: BEAD, at: f.up(-z * .05), A: f.A, D: f.u, len: z * .1, wid: R * .95, col: GREEN.spring, ord: .2, sway: f.sway, phase: f.phase, thin: .1 });
  },
  lala(bed, f, z, c, r) {
    for (const k of [0, 1]) for (let i = 0; i < 3; i++) petal(bed, { ...f, at: f.up(z * .01 * k) }, (i + k * .5) * TAU / 3 + r.n() * .15, { len: z * .82, wid: z * .55, open: lerp(.98, .74, k) + r.n() * .08, curve: r.r(-.1, .35), cup: 1.0, ruffle: .05, waves: 11, roll: r.r(0, .4), shape: 'heart', col: c, vein: 26, shade: .55, sheen: .5, thin: 1.1, gloss: .2, vary: .03, ord: .45 + k * .15, shut: .05, flutter: .014 });
    bed.put({ mode: BEAD, at: f.up(z * .1), A: f.A, D: f.u, len: z * .11, wid: z * .075, col: [[.38, .07, 130], [.5, .09, 125], [.6, .09, 118]], ord: .85, sway: f.sway, phase: f.phase, vein: 5 });
    const M = bed.lod === 'fine' ? 64 : 16; for (let i = 0; i < M; i++) { const a = i * GOLDEN, o = r.r(.35, 1.15), L = z * r.r(.16, .27), d = f.dir(a), T = add(add([0, 0, 0], f.A, Math.cos(o)), d, Math.sin(o)), g = f.up(z * .03);
      petal(bed, { ...f, at: g }, a, { mode: TUBE, len: L, wid: z * .005, open: o, col: [[.2, .04, 320], [.24, .05, 320], [.3, .05, 320]], ord: .86, tip: .1 }); bed.put({ mode: BEAD, at: add(g, T, L), A: norm(add(T, [0, .4, 0])), D: f.u, len: z * .022, wid: z * .012, col: [[.16, .03, 300], [.24, .04, 300], [.34, .05, 290]], ord: .92, sway: f.sway, phase: f.phase }); }
  },
};

// stem, leaves and head together. (x, y, z) is where it leaves the ground.
export function plant(bed, o) {
  const keep = bed.rand, r = bed.rand = rng(o.seed ?? 1), sp = o.species, z = o.size, H = o.h, ph = o.phase ?? r() * TAU, sw = o.sway ?? .035 * (.3 + H);
  const c = o.palette || PALETTE[sp], base = [o.x, o.y, o.z || 0], lean = o.lean ?? r.n() * .16, top = [o.x + lean * H, o.y + H, (o.z || 0) + (o.toward ?? .05) * H];
  const tilt = o.tilt ?? .42, yaw = o.yaw ?? r.n() * .5, g = { gulab: GREEN.rose, motia: GREEN.rose, nargis: GREEN.silver, genda: GREEN.moss, lala: GREEN.moss, kanwal: GREEN.spring, surajmukhi: GREEN.spring }[sp], f = head(top, tilt, yaw, sw, ph);
  const small = bed.lod === 'low', put = { sway: sw, phase: ph };
  if (H > .03) {
    const neck = f.up(-z * ({ genda: .22, motia: .3, surajmukhi: .1 }[sp] || .08)), s = stem(bed, base, neck, z * ({ nargis: .045, motia: .022, lala: .024, gulab: .036, surajmukhi: .05 }[sp] || .036), (r() < .5 ? -1 : 1) * r.r(.12, .4), g, { ...put, sway: -sw, ribs: sp === 'nargis' ? 4 : 0 });
    if (!small && sp !== 'kanwal') { const n = o.leaves ?? (sp === 'nargis' ? 4 : 4);
      for (let i = 0; i < n; i++) { const u = lerp(.1, .8, (i + r() * .3) / n), p = s.at(u), a = i * 2.2 + r(), out = [Math.cos(a), .55, Math.sin(a) * .8 + .25], q = { ...put, sway: sw * u ** 1.5 };
        if (sp === 'nargis') leaf(bed, add(base, [Math.cos(a) * z * .06, 0, Math.sin(a) * z * .05]), [Math.cos(a) * .22, 1, Math.sin(a) * .2], [-Math.cos(a), .3, .8], H * r.r(.7, 1.05), z * .065, g, { ...put, curve: r.r(.2, .9), cup: .9, vein: 6, shape: 'blade', sway: -sw * .6 });
        else if (sp === 'genda' || sp === 'lala') { const L = z * lerp(1.15, .7, u), rib = add(p, norm(out), L); stem(bed, p, rib, z * .012, .4, g, { ...q, side: [0, -1, 0] }); const pairs = 6;
          for (let k = 1; k <= pairs; k++) { const w = k / pairs, b = add(p, norm(out), L * w), side = norm(cross(norm(out), [0, .3, 1])); for (const e of k === pairs ? [0] : [-1, 1]) leaf(bed, add(b, [0, -.05 * z * Math.sin(w * 3), 0]), add(norm(out), side, e * 1.35), [0, .5, 1], L * lerp(.5, .3, w), L * .075, g, { ...q, curve: .5, vein: 5 }); } }
        else if (sp === 'surajmukhi') { const L = z * lerp(1.0, .7, u), d = norm(out), q0 = add(p, d, L * .3); stem(bed, p, q0, z * .018, .3, g, q); leaf(bed, q0, d, [0, .8, .6], L, L * .42, g, { ...q, curve: r.r(.6, 1.2), vein: 7 }); }
        else { const L = z * (sp === 'motia' ? .62 : .72), d = norm(out), q0 = add(p, d, L * .4); stem(bed, p, q0, z * .014, .3, g, q); const side = norm(cross(d, [0, .4, 1]));
          leaf(bed, q0, d, [0, .75, .7], L * 1.05, L * .33, g, { ...q, curve: r.r(.5, 1.1) }); for (const e of [-1, 1]) leaf(bed, add(p, d, L * .3), add(d, side, e * 1.1), [e * .1, .75, .7], L * .74, L * .24, g, { ...q, curve: r.r(.4, 1) }); }
      } }
    if (sp === 'motia' && !small) { for (let i = 0; i < (o.heads ?? 6); i++) { const a = i * 1.3 + r(), b = s.at(lerp(.6, .93, i / 6)), t = add(b, [Math.cos(a) * z * r.r(.7, 1.15), z * r.r(.35, .95), Math.sin(a) * z * .7 + .02]); stem(bed, b, t, z * .012, .5, g, put); const y = Math.atan2(t[0] - b[0], 1) * 1.5;
        if (i % 3 === 2) { const k = head(t, 1.2, y, sw, ph); for (let j = 0; j < 5; j++) petal(bed, k, j * GOLDEN, { len: z * .34, wid: z * .11, open: .03, curve: -.1, cup: 2.4, shape: 'point', col: [[.82, .08, 120], [.95, .02, 108], [.93, .05, 5]], ord: .6, thin: .8, vein: 5 }); }
        else FLOWERS.motia(bed, head(t, r.r(.15, .7), y + r.n() * .3, sw, ph), z * r.r(.44, .54), c, r); } }
  }
  FLOWERS[sp](bed, f, sp === 'motia' ? z * .56 : z, c, r); bed.rand = keep; return f;
}
