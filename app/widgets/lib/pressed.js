// pressed.js: a flower that spent a month inside a heavy book. Flat, a little faded, every vein showing.
// Each kind of memory has its own plant, and each memory its own specimen.
import { fromLch, lch } from './color.js';
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.n = () => (f() + f() + f() - 1.5) / 1.5; return f; }
const wob = r => { const a = [0, 1, 2, 3].map(i => [r.r(1.5, 3) * (i * 1.7 + 1), r() * TAU, 1 / (i + 1.4)]); return t => a.reduce((s, k) => s + Math.sin(t * k[0] + k[1]) * k[2], 0) / 2; };

const SHAPE = {
  round: u => Math.pow(Math.sin(Math.PI * Math.pow(u, .72) * .97 + .02), .62),
  fan: u => u < .82 ? .1 + .9 * Math.pow(u / .82, .8) : Math.sqrt(Math.max(0, 1 - ((u - .82) / .18) ** 2.4)),
  strap: u => (.42 + .58 * Math.sin(Math.min(1, u / .72) * Math.PI / 2)) * Math.sqrt(Math.max(0, 1 - clamp((u - .8) / .2) ** 2.6)),
  ray: u => (.35 + .65 * Math.sin(Math.min(1, u / .6) * Math.PI / 2)) * Math.sqrt(Math.max(0, 1 - clamp((u - .62) / .38) ** 2.2)),
  leaf: u => Math.pow(Math.sin(Math.PI * Math.pow(u, .6)), 1.05),
};

export function pressed({ type = 'like', seed = 1, color = '#C8405F', w = 260, h = 260, scale = 2, dark = false, plain = null, head = false }) {
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); const x = c.getContext('2d'); x.scale(scale, scale); x.lineCap = 'round'; x.lineJoin = 'round';
  const r = rng(seed ^ 0x51ed), [, C, H] = lch(color), k = Math.min(1, C / .09);
  // plain: a single ink (used for a cyanotype); otherwise the colour as it dries
  const tone = plain ? (l, ch, hue, a = 1) => `rgba(${plain},${clamp(a * (.25 + l))})` : (l, ch, hue, a = 1) => { const q = fromLch(clamp(dark ? l * .84 + .16 : l, .05, .98), ch, hue), n = parseInt(q.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const P = { l: .63, c: Math.max(.03, Math.min(.155, C * .92)) * (k > .3 ? 1 : .6), h: H }, G = { l: .5, c: .07, h: 118 + r.n() * 14 };
  const mul = () => { x.globalCompositeOperation = plain || dark ? 'source-over' : 'multiply'; };
  const line = (pts, col, lw) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); };
  const run01 = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  // one petal or leaf lying flat: an outline with a nervous edge, then the veins drawn into it
  function blade(bx, by, dir, len, wid, o = {}) {
    const S = SHAPE[o.shape || 'round'], col = o.col || P, bend = o.bend ?? r.n() * .25, N = 44, e1 = wob(r), e2 = wob(r), rough = o.rough ?? .06, L = [], R = [], ax = [];
    let px = bx, py = by, a = dir - bend / 2; for (let i = 0; i <= N; i++) { ax.push([px, py, a]); px += Math.cos(a) * len / N; py += Math.sin(a) * len / N; a += bend / N; }
    const at = (u, v) => { const i = clamp(u) * N, j = Math.min(N - 1, Math.floor(i)), t = i - j, A = ax[j], B = ax[j + 1], W = S(clamp(u, .002, .999)) * wid * (1 + rough * (v > 0 ? e1(u * 5) : e2(u * 5)) * (.3 + u)), q = lerp(A[2], B[2], t); return [lerp(A[0], B[0], t) - Math.sin(q) * v * W, lerp(A[1], B[1], t) + Math.cos(q) * v * W]; };
    const tooth = o.tooth || 0; for (let i = 0; i <= N; i++) { const u = i / N, z = tooth ? 1 + tooth * ((i % 2) - .5) * Math.sin(Math.PI * u) : 1; L.push(at(u, z)); R.push(at(u, -z)); }
    const edge = [...L, ...R.reverse()], shape = () => { x.beginPath(); edge.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); };
    x.save(); mul(); shape();
    const tip = at(1, 0), g = x.createLinearGradient(bx, by, tip[0], tip[1]), dl = r.n() * .035, dh = r.n() * 7, op = o.a ?? .86;
    g.addColorStop(0, tone(col.l - (o.base ?? .16) + dl, col.c * 1.1, col.h + dh - 6, op)); g.addColorStop(.35, tone(col.l + .05 + dl, col.c, col.h + dh, op)); g.addColorStop(.8, tone(col.l + .11 + dl, col.c * .92, col.h + dh + 3, op)); g.addColorStop(1, tone(col.l + .03 + dl, col.c * .85, col.h + dh + 8, op));
    x.fillStyle = g; x.fill(); x.clip(); x.globalCompositeOperation = 'source-over';
    if (wid > 6) for (let i = 0; i < 7; i++) {            // dried unevenly
      const q = at(r.r(.15, 1), r.r(-.9, .9)), R0 = wid * r.r(.25, .8), b = x.createRadialGradient(q[0], q[1], 0, q[0], q[1], R0), up = r() < .5; b.addColorStop(0, tone(col.l + (up ? .2 : -.12), col.c * (up ? .7 : 1), col.h + (up ? 0 : 10), .13)); b.addColorStop(1, tone(col.l, col.c, col.h, 0)); x.fillStyle = b; x.fillRect(q[0] - R0, q[1] - R0, R0 * 2, R0 * 2); }
    if (o.shape === 'leaf') {
      const n = o.ribs || 8; for (const s of [-1, 1]) for (let i = 1; i <= n; i++) { const u0 = i / (n + 1.2), u1 = Math.min(.98, u0 + .2 + .06 * r.n()); line(run01(8, t => at(lerp(u0, u1, t ** 1.2), s * t * .94)), tone(col.l - .15, col.c, col.h, .4), .55); }
      if (wid > 5) for (let i = 0; i < 60; i++) { const u = r.r(.08, .95), v = r.r(-.9, .9); line([at(u, v), at(u + .03, v + .1 * Math.sign(v))], tone(col.l - .1, col.c, col.h, .18), .35); }
      line(run01(20, t => at(t, 0)), tone(col.l - .2, col.c, col.h, .75), Math.min(1, .3 + wid / 10));
    } else {
      const n = Math.max(3, Math.round((o.veins || 26) * clamp(wid / 26, .3, 2.2)));
      for (let i = 0; i < n; i++) { const v0 = lerp(-.97, .97, (i + r() * .7) / n), end = r.r(.55, .985), bow = r.n() * .06, deep = i % 4 === 0; line(run01(10, t => at(t * end + .01, v0 * (1 + bow * Math.sin(t * 5)))), tone(col.l - (deep ? .2 : .11), col.c * 1.12, col.h - 5, deep ? .34 : .24), deep ? .6 : .38);
        if (deep && r() < .8 && wid > 8) for (const s of [-1, 1]) { const u0 = r.r(.35, .6); line(run01(4, t => at(lerp(u0, Math.min(.96, u0 + .32), t), v0 + s * t * .13)), tone(col.l - .14, col.c, col.h, .2), .35); } }
      if (wid > 8) for (let i = 0; i < (o.crease ?? 2); i++) { const v = r.r(-.6, .6), u0 = r.r(.2, .5), j = r.n() * .05, f = run01(5, t => at(lerp(u0, .97, t), v + j * t + t * .12 * Math.sign(v))); line(f, tone(col.l - .24, col.c, col.h - 4, .3), 1); line(f.map(p => [p[0] + .8, p[1] + .5]), tone(.95, .02, col.h, .28), .7); }
    }
    x.restore(); x.save(); shape(); x.strokeStyle = tone(col.l - .2, col.c * .9, col.h + 12, .42); x.lineWidth = Math.min(.6, .2 + wid / 12); x.stroke(); x.restore(); return at;
  }
  function stalk(pts, w0, w1, col = G) {                 // pts: a few points; the stem runs smoothly through them
    const q = t => { const n = pts.length - 1, f = clamp(t) * n, i = Math.min(n - 1, Math.floor(f)), s = f - i, p = j => pts[clamp(j, 0, n)], [a, b, e, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (e[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * e[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * e[k] + d[k]) * s ** 3)); };
    const M = 60, A = [], B = []; for (let i = 0; i <= M; i++) { const t = i / M, p = q(t), n = q(t + .01), m = q(t - .01), a = Math.atan2(n[1] - m[1], n[0] - m[0]), W = lerp(w0, w1, t) / 2 * (1 + .06 * Math.sin(i * 1.7)); A.push([p[0] - Math.sin(a) * W, p[1] + Math.cos(a) * W]); B.push([p[0] + Math.sin(a) * W, p[1] - Math.cos(a) * W]); }
    x.save(); x.beginPath(); [...A, ...[...B].reverse()].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fillStyle = tone(col.l, col.c, col.h, .95); x.fill();
    line(A, tone(col.l - .16, col.c, col.h, .55), Math.min(.7, w0 / 3)); line(B, tone(col.l + .14, col.c, col.h, .5), Math.min(.7, w0 / 3)); x.restore(); return q;
  }
  const dots = (cx, cy, R, n, l, ch, hue, s0, s1) => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + r.n() * .3, d = Math.sqrt((i + .5) / n) * R; x.beginPath(); x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r.r(s0, s1), r.r(s0, s1) * .8, a, 0, TAU); x.fillStyle = tone(l + r.n() * .13, ch, hue + r.n() * 10, .95); x.fill(); } };
  const hair = (cx, cy, a, L, col, lw, bead) => { const b = a + r.n() * .25, mx = cx + Math.cos(a) * L * .6, my = cy + Math.sin(a) * L * .6, ex = mx + Math.cos(b) * L * .4, ey = my + Math.sin(b) * L * .4; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(mx, my, ex, ey); x.strokeStyle = tone(col.l, col.c, col.h, .8); x.lineWidth = lw; x.stroke(); if (bead) { x.beginPath(); x.ellipse(ex, ey, bead * 1.3, bead * .75, b, 0, TAU); x.fillStyle = tone(.3, .06, 60, .9); x.fill(); } };

  // ---------------------------------------------------------------- the plants
  const HEAD = {
    poppy(cx, cy, R) { const n = 5, a0 = r() * TAU; for (const i of [0, 2, 4, 1, 3]) blade(cx, cy, a0 + i * TAU / n + r.n() * .16, R * r.r(.92, 1.06), R * r.r(.58, .7), { shape: 'fan', veins: 40, rough: .11, crease: 3, a: .74, base: .3 });
      for (let i = 0; i < 46; i++) hair(cx, cy, i * 2.39996, R * r.r(.17, .33), { l: .28, c: .03, h: 330 }, .55, R * .014); dots(cx, cy, R * .085, 26, .48, .07, 120, R * .012, R * .022); },
    cosmos(cx, cy, R) { const n = 8, a0 = r() * TAU; for (const i of [0, 2, 4, 6, 1, 3, 5, 7]) blade(cx, cy, a0 + i * TAU / n + r.n() * .09, R * r.r(.93, 1.05), R * r.r(.25, .31), { shape: 'strap', veins: 22, rough: .05, crease: 1, a: .78, base: .12 }); dots(cx, cy, R * .17, 90, .56, .12, 72, R * .013, R * .026); dots(cx, cy, R * .08, 24, .4, .08, 55, R * .01, R * .02); },
    daisy(cx, cy, R) { const n = 21, a0 = r() * TAU, pale = { l: P.l + .13, c: P.c * .6, h: P.h }; for (let j = 0; j < n; j++) { const i = (j * 8) % n; blade(cx, cy, a0 + i * TAU / n + r.n() * .07, R * r.r(.86, 1.05), R * r.r(.085, .11), { shape: 'ray', col: pale, veins: 12, rough: .05, crease: 0, a: .74, base: .08 }); } dots(cx, cy, R * .27, 190, .6, .125, 78, R * .012, R * .026); dots(cx, cy, R * .15, 60, .5, .11, 62, R * .012, R * .022); },
    thistle(cx, cy, R, up) { for (let i = 0; i < 170; i++) hair(cx + r.n() * R * .16, cy, up + lerp(-.8, .8, r()) * (r() < .5 ? 1 : .6), R * r.r(.55, 1.02), { l: P.l - .06 + r.n() * .14, c: P.c, h: P.h + r.n() * 12 }, r.r(.5, 1.1), 0);
      const V = { l: .47, c: .06, h: 125 }; for (let row = 5; row >= 0; row--) for (let i = 0; i < 9; i++) { const s = (i + (row % 2) * .5) / 8.5 * 2 - 1, y = row / 5, half = R * .34 * Math.sin(Math.PI * lerp(.25, .85, 1 - y)); blade(cx + s * half * Math.sin(up + Math.PI) * -1 * -1, cy + R * lerp(.02, .5, 1 - y) * 1 - R * .02, up + s * .75, R * .2, R * .038, { shape: 'leaf', col: V, a: .95, ribs: 2 }); } },
    bell(cx, cy, R, up) { for (const i of [0, 4, 1, 3, 2]) blade(cx - Math.cos(up) * R * .5, cy - Math.sin(up) * R * .5, up + (i - 2) * .3 + r.n() * .04, R * r.r(1.25, 1.45), R * .3, { shape: 'round', veins: 26, a: .68, bend: (i - 2) * .32, base: .1, crease: 1 }); for (const s of [-1, 0, 1]) blade(cx - Math.cos(up) * R * .56, cy - Math.sin(up) * R * .56, up + s * .6, R * .42, R * .07, { shape: 'leaf', col: G, ribs: 2 }); },
    pansy(cx, cy, R) { const D = { l: P.l - .16, c: P.c, h: P.h - 8 }, Y = { l: .74, c: .1, h: 82 }; for (const [a, l, wd, col] of [[-2.15, 1, .55, D], [-1, 1, .55, D], [2.85, .86, .46, P], [.3, .86, .46, P]]) blade(cx, cy, a, R * l, R * wd, { shape: 'fan', col, veins: 38, a: .8 }); blade(cx, cy, Math.PI / 2, R * .95, R * .62, { shape: 'fan', veins: 46, a: .8, base: .02 });
      for (let i = 0; i < 34; i++) { const a = Math.PI / 2 + lerp(-1.5, 1.5, i / 33); hair(cx, cy + R * .05, a, R * r.r(.25, .5) * (.6 + .4 * Math.sin(i / 33 * Math.PI)), { l: .2, c: .06, h: P.h }, 1, 0); } blade(cx, cy, Math.PI / 2, R * .3, R * .15, { shape: 'round', col: Y, veins: 8, a: .95, base: 0 }); },
  };
  const bloom = (kind, cx, cy, R, up = -Math.PI / 2) => HEAD[kind](cx, cy, R, up);
  const way = (q, t) => { const p = q(t), z = q(Math.min(1, t + .03)); return [p, Math.atan2(z[1] - p[1], z[0] - p[0])]; };
  const leafy = (q, n, L, W, o = {}) => { for (let i = 0; i < n; i++) { const t = lerp(o.from ?? .12, o.to ?? .68, n < 2 ? .5 : i / (n - 1)), [p, a] = way(q, t), s = i % 2 ? 1 : -1; blade(p[0], p[1], a + s * r.r(.5, .85), L * r.r(.8, 1.1) * lerp(1, .7, t), W * r.r(.85, 1.1), { shape: 'leaf', col: { l: G.l + r.n() * .04, c: G.c, h: G.h + r.n() * 8 }, bend: s * r.r(.1, .5), a: .88, base: .05, ...o.leaf }); } };
  const feather = (q, n, L) => { for (let i = 0; i < n; i++) { const [p, a] = way(q, lerp(.1, .75, i / (n - 1))), s = i % 2 ? 1 : -1, d = a + s * r.r(.5, .8), e = L * r.r(.8, 1.1), rib = stalk([p, [p[0] + Math.cos(d) * e * .5, p[1] + Math.sin(d) * e * .5], [p[0] + Math.cos(d - s * .12) * e, p[1] + Math.sin(d - s * .12) * e]], 1.1, .5); for (let j = 1; j < 9; j++) for (const g of [-1, 1]) { const m = rib(j / 9); blade(m[0], m[1], d + g * .75, e * .32 * (1.15 - j / 11), e * .022, { shape: 'leaf', col: G, ribs: 1, a: .92 }); } } };

  const m = Math.min(w, h), sg = r() < .5 ? -1 : 1;
  if (head) { bloom({ like: 'poppy', idea: 'cosmos', lesson: 'daisy', dislike: 'thistle', person: 'bell', reference: 'pansy' }[type] || 'cosmos', w / 2, h / 2, m * .46); return c; }
  const foot = [w * (.5 - sg * .1), h * .985], tall = h > w * 1.05, top = (R, off = 0) => [w * (.5 + sg * (.05 + off)), R + m * .03];
  const run = (R, o = {}) => { const t = top(R, o.off), q = stalk([foot, [w * (.5 - sg * .13), h * .72], [w * (.5 + sg * .02), lerp(h, t[1], .72)], [t[0], t[1] + (o.drop || 0)]], m * .02, m * .012); (o.leaves || leafy)(q, o.n ?? 3, o.L ?? m * .3, o.W ?? m * .068, o); return [q, t]; };
  const side = (q, t0, dx, dy, w0 = m * .01) => { const p = q(t0), e = [p[0] + dx, p[1] + dy]; stalk([p, [p[0] + dx * .45, p[1] + dy * .3], e], w0, w0 * .8); return e; };
  const PLANT = {
    like() { const R = m * (tall ? .4 : .37), [q, t] = run(R, { leaves: feather, n: 4, L: m * .3 }), e = side(q, .42, sg * -m * .3, -m * .2); for (const s of [-.35, .3]) blade(e[0], e[1] + m * .015, -Math.PI / 2 + s * .4, m * .15, m * .042, { shape: 'leaf', col: G, ribs: 3 }); bloom('poppy', ...t, R); },
    idea() { const R = m * .34, [q, t] = run(R, { leaves: feather, n: 5, L: m * .27, off: .04 }), e = side(q, .38, sg * -m * .29, -m * .26); bloom('cosmos', e[0], e[1], m * .19); bloom('cosmos', ...t, R); },
    lesson() { const R = m * .29, [q, t] = run(R, { n: 4, L: m * .26, W: m * .045 }), e = side(q, .4, sg * m * .3, -m * .22); bloom('daisy', e[0], e[1], m * .185); bloom('daisy', ...t, R); },
    dislike() { const R = m * .4, [, t] = run(R, { n: 5, L: m * .36, W: m * .07, drop: R * .5, leaf: { tooth: .75, ribs: 7, rough: .2 } }); bloom('thistle', t[0], t[1], R); },
    person() { const q = stalk([foot, [w * (.5 - sg * .1), h * .6], [w * (.5 + sg * .02), h * .3], [w * (.5 + sg * .16), h * .08]], m * .018, m * .006); leafy(q, 3, m * .34, m * .075, { to: .42 }); for (let i = 0; i < 6; i++) { const t0 = lerp(.48, .97, i / 5), s = i % 2 ? 1 : -1, R = m * lerp(.13, .06, i / 5), e = side(q, t0, s * R * 1.25, -R * .1, m * .007); bloom('bell', e[0] + s * R * .3, e[1] + R * .75, R, Math.PI / 2 - s * .45); } },
    reference() { const R = m * .29, [q, t] = run(R, { n: 4, L: m * .25, W: m * .07, leaf: { tooth: .25 } }), e = side(q, .36, sg * -m * .27, -m * .13); bloom('pansy', e[0], e[1], m * .165); bloom('pansy', ...t, R); },
    history() { const q = stalk([foot, [w * (.5 - sg * .05), h * .6], [w * .5, h * .3], [w * (.5 + sg * .05), h * .03]], m * .018, m * .005); leafy(q, 4, m * .32, m * .035, { to: .36 }); for (let i = 0; i < 40; i++) { const p = q(lerp(.42, .985, i / 39)), s = i % 2 ? 1 : -1, L = m * lerp(.105, .03, i / 39); for (let j = 0; j < 3; j++) blade(p[0], p[1], -Math.PI / 2 + s * r.r(.35, 1.35), L * r.r(.8, 1.1), L * .24, { shape: 'round', veins: 9, a: .72, crease: 0 }); } },
    fact() { const q = stalk([foot, [w * (.5 - sg * .06), h * .75], [w * .5, h * .5]], m * .018, m * .012), t = q(1); leafy(q, 3, m * .3, m * .035, { leaf: { tooth: .5 } }); const pale = { l: P.l + .1, c: P.c * .8, h: P.h }; for (let i = 0; i < 17; i++) { const a = -Math.PI / 2 + lerp(-1.2, 1.2, i / 16), L = m * lerp(.42, .36, Math.abs(i - 8) / 8) * r.r(.9, 1.05), e = [t[0] + Math.cos(a) * L, t[1] + Math.sin(a) * L * .95]; stalk([t, [t[0] + Math.cos(a) * L * .55, t[1] + Math.sin(a) * L * .6], e], .9, .5); for (let j = 0; j < 13; j++) { const b = r() * TAU, d = m * .05 * Math.sqrt(r()); for (let n = 0; n < 5; n++) blade(e[0] + Math.cos(b) * d, e[1] + Math.sin(b) * d, n * TAU / 5 + b, m * .016, m * .0075, { col: pale, veins: 3, a: .8, crease: 0 }); } } },
    'how-i-work'() { const q = stalk([foot, [w * (.5 - sg * .12), h * .62], [w * .5, h * .3], [w * (.5 + sg * .2), h * .04]], m * .016, m * .003), n = 19, F = { l: P.l - .1, c: P.c * .8, h: P.h }; for (let i = 0; i < n; i++) { const t0 = lerp(.16, .985, i / (n - 1)), [p, a] = way(q, t0), L = m * .36 * Math.sin(Math.PI * lerp(.24, .97, t0)) ** .9; for (const s of [-1, 1]) { const d = a + s * 1.15, N = Math.max(3, Math.round(L / (m * .024))); for (let j = N; j >= 1; j--) { const u = j / N; for (const g of [-1, 1]) blade(p[0] + Math.cos(d - s * u * .22) * L * u, p[1] + Math.sin(d - s * u * .22) * L * u, d - s * .2 + g * 1.05, m * .047 * (1.12 - u * .85), m * .0125, { shape: 'round', col: F, veins: 3, a: .86, crease: 0, rough: .1 }); } x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[0] + Math.cos(d) * L * .5, p[1] + Math.sin(d) * L * .5, p[0] + Math.cos(d - s * .22) * L, p[1] + Math.sin(d - s * .22) * L); x.strokeStyle = tone(F.l - .15, F.c, F.h, .8); x.lineWidth = .7; x.stroke(); } } },
    decision() { const R = m * .33, [, t] = run(R, { n: 4, L: m * .28, W: m * .07 }); bloom('poppy', ...t, R); },
  };
  (PLANT[type] || PLANT.decision)(); return c;
}
