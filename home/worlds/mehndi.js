// mehndi.js: henna, drawn one line at a time. Every memory is a motif; new ones are wet paste, old ones have gone deep into the skin.
import { World, TAU, PI, clamp, lerp, ease, smooth, rng, mixSeed, mix, css, contrast, typeIndex, strokeInto, dotInto, bez, arc, spiral, cut, paper, makeCanvas, freeCanvas } from './lib-b.js';

// ---------- a hand holding a cone. Everything is drawn in a unit circle with up as -y; w is the width of one line.
class Cone {
  constructor(w) { this.w = w; this.ops = []; this.m = [1, 0, 0, 1, 0, 0]; this.st = []; }
  at(x, y, r = 0, s = 1, sx = 1) { this.st.push(this.m); const [a, b, c, d, e, f] = this.m, C = Math.cos(r) * s, S = Math.sin(r) * s; this.m = [(a * C + c * S) * sx, (b * C + d * S) * sx, -a * S + c * C, -b * S + d * C, a * x + c * y + e, b * x + d * y + f]; return this; }
  up() { this.m = this.st.pop(); return this; }
  tr(P) { const [a, b, c, d, e, f] = this.m, Q = new Array(P.length); for (let i = 0; i < P.length; i += 2) { Q[i] = a * P[i] + c * P[i + 1] + e; Q[i + 1] = b * P[i] + d * P[i + 1] + f; } return Q; }
  line(P, k = 1, a = .18, b = .18) { this.ops.push({ P: this.tr(P), w: this.w * k, a, b }); return this; }
  dot(x, y, r = 1) { const p = this.tr([x, y]); this.ops.push({ x: p[0], y: p[1], r: this.w * r }); return this; }
  fill(P) { this.ops.push({ P: this.tr(P), solid: true }); return this; }
  fits(len, k = 3.2, lo = 1, hi = 40) { const s = Math.hypot(this.m[0], this.m[1]); return clamp(Math.round(len * s / (this.w * k)), lo, hi); }
}
const area = P => { let s = 0; for (let i = 0, n = P.length; i < n; i += 2) { const j = (i + 2) % n; s += P[i] * P[j + 1] - P[j] * P[i + 1]; } return s; };
function trace(ops, p = 1, lit = true) {
  const body = new Path2D(), shine = new Path2D(), n = ops.length * p; let tip = null;
  for (let i = 0; i < ops.length && i < n; i++) {
    const o = ops[i], k = Math.min(1, n - i);
    if (o.r) { const r = o.r * (.4 + .6 * k); dotInto(body, o.x, o.y, r); if (lit) dotInto(shine, o.x - r * .28, o.y - r * .32, r * .34); tip = [o.x, o.y]; continue; }
    if (o.solid) { if (k < .5) continue; let P = o.P; if (area(P) > 0) { const Q = []; for (let j = P.length - 2; j >= 0; j -= 2) Q.push(P[j], P[j + 1]); P = Q; } body.moveTo(P[0], P[1]); for (let j = 2; j < P.length; j += 2) body.lineTo(P[j], P[j + 1]); body.closePath(); continue; }
    const P = k < 1 ? cut(o.P, k) : o.P; strokeInto(body, P, o.w, o.a, k < 1 ? 0 : o.b, 0, 0, i); if (lit) strokeInto(shine, P, o.w * .3, .4, .4, -o.w * .16, -o.w * .2, i); tip = P.slice(-2);
  }
  return { body, shine, tip };
}

/** many lines at once, in handfuls: one enormous path is far slower to fill than many small ones */
const inkIn = (g, ops) => { for (let i = 0; i < ops.length; i += 90) g.fill(trace(ops.slice(i, i + 90), 1, false).body); };

// ---------- the vocabulary
const petal = (len, wid, tip = .8, n = 9) => { const L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, x = wid * Math.sin(PI * t ** tip) ** .85 * (1 - t * .12); L.push(-x, -len * t); R.unshift(x, -len * t); } return [...L, ...R]; };
function leaf(c, x, y, r, len, wid, veins = true) {
  c.at(x, y, r); c.line(petal(len, wid, .8), 1, .1, .1);
  if (veins) { c.line([0, 0, wid * .05, -len * .45, 0, -len * .86], .7, .1, .4); const n = c.fits(len, 5, 2, 9); for (let i = 1; i < n; i++) { const t = .14 + .66 * i / n, q = wid * .72 * Math.sin(PI * t ** .8); for (const s of [-1, 1]) c.line([0, -len * t, s * q * .55, -len * (t + .06), s * q, -len * (t + .15)], .55, 0, .5); } }
  else c.fill(petal(len * .84, wid * .62, .8)); c.up();
}
const tendril = (c, x, y, a, s, dir) => c.line(spiral(x + Math.cos(a) * s, y + Math.sin(a) * s, s, s * .08, a + PI, dir * 1.35), .8, .1, .5);
function flower(c, x, y, r, n, hatch = 1) {
  c.at(x, y); const core = r * .26;
  for (let i = 0; i < n; i++) { c.at(0, 0, i / n * TAU); c.at(0, -core * .9); const l = r - core * .9, w = Math.min(l * .46, PI * r * .62 / n); c.line(petal(l, w, .72, 7), 1, .1, .1); const q = c.fits(w * 2, 2.6, 0, 7); if (hatch && q > 1) for (let j = 0; j < q; j++) { const u = (j + .5) / q * 2 - 1; c.line([u * w * .5, -l * .06, u * w * .72, -l * (.56 - .22 * Math.abs(u))], .6, 0, .7); } c.up().up(); }
  c.line(arc(0, 0, core, 0, TAU, 14), 1, 0, 0); if (core > c.w * 3) c.line(spiral(0, 0, core * .7, 0, 0, 1.6), .8, .1, .3); else c.dot(0, 0, 1); c.up();
}
/** ambi: a fat drop whose tip curls over. Returns points along its outside for scallops. */
function ambi(c, s, dir, inside) {
  const N = 26, spine = [], prof = []; let x = 0, y = s * .52, step = s * 2.15 / N; for (let i = 0; i <= N; i++) { const t = i / N, a = -PI / 2 - dir * .5 + dir * (t ** 1.9) * 4.1; spine.push([x, y, a]); prof.push(t < .3 ? Math.sqrt(1 - (1 - t / .3) ** 2) : Math.cos((t - .3) / .7 * PI / 2) ** .82); x += Math.cos(a) * step; y += Math.sin(a) * step; }
  const hull = (R, a = 0, b = 1) => { const L = [], Q = []; for (let i = Math.ceil(a * N); i <= b * N; i++) { const [px, py, h] = spine[i], k = R * prof[i]; L.push(px + Math.sin(h) * k, py - Math.cos(h) * k); Q.unshift(px - Math.sin(h) * k, py + Math.cos(h) * k); } return [...Q, ...L]; };
  const out = hull(s * .52); c.line(out, 1.35, .06, .06); c.line(hull(s * .52 - c.w * 2.3, 0, .92), .7, .05, .05);
  const [bx, by] = spine[Math.round(N * .3)]; inside(bx, by, s * .52 - c.w * 4.4);
  const n = c.fits(s * .8, 3.4, 2, 12); for (let i = 0; i < n; i++) { const j = Math.round(N * lerp(.54, .84, i / n)), [px, py, h] = spine[j], k = s * .52 * prof[j] - c.w * 2.6; if (k < c.w) break; c.line([px + Math.sin(h) * k, py - Math.cos(h) * k, px + Math.cos(h) * k * .35, py + Math.sin(h) * k * .35, px - Math.sin(h) * k, py + Math.cos(h) * k], .6, .2, .2); }
  return out;
}
function scallop(c, P, gap, h, dots = true) { // little humps with a dot over each, walking along a line; the outside is on its left
  let acc = 0, px = P[0], py = P[1]; for (let i = 2; i < P.length; i += 2) { acc += Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]); if (acc < gap) continue; acc = 0; const x = P[i], y = P[i + 1], dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l; c.line(bez(px, py, px + nx * h, py + ny * h, x + nx * h, y + ny * h, x, y, 6), .75, .1, .1); if (dots) c.dot((px + x) / 2 + nx * h * 1.35, (py + y) / 2 + ny * h * 1.35, .75); px = x; py = y; }
}
const dense = (P, k = 4) => { const Q = []; for (let i = 0; i < P.length - 2; i += 2) for (let j = 0; j < k; j++) Q.push(lerp(P[i], P[i + 2], j / k), lerp(P[i + 1], P[i + 3], j / k)); Q.push(...P.slice(-2)); return Q; };

const MOTIFS = [
  function ambiMotif(c, r) { const d = r() < .5 ? -1 : 1, k = r(); const o = ambi(c, .98, d, (x, y, q) => { if (k < .4) c.line(spiral(x, y, q * .8, 0, r() * TAU, d * c.fits(q, 3.4, 1, 4)), .9); else if (k < .75) flower(c, x, y, q * .86, 6 + (r() * 3 | 0)); else { for (let i = 0; i < 5; i++) leaf(c, x, y + q * .7, (i - 2) * .5, q * 1.3, q * .22, false); } }); scallop(c, dense(o), Math.max(.13, c.w * 3.6), Math.max(.07, c.w * 2)); },
  function gulab(c, r) { // a rose is a spiral that kept adding petals
    const a = r() * TAU, d = r() < .5 ? -1 : 1; c.line(spiral(0, 0, .3, .02, a, d * 2), 1); const L = clamp(c.fits(.6, 6, 1, 4), 2, 4); for (let j = 0; j < L; j++) { const q = lerp(.36, .8, j / (L - 1 || 1)), n = 4 + j; for (let i = 0; i < n; i++) { const b = a + d * (i / n * TAU + j * .5), e = b + d * TAU / n * 1.12; c.line(Array.from({ length: 10 }, (_, m) => { const t = m / 9, u = lerp(b, e, t), z = q * (.9 + .24 * Math.sin(PI * t)); return [Math.cos(u) * z, Math.sin(u) * z]; }).flat(), 1.1, .2, .2); const h = c.fits(q * TAU / n, 3.1, 1, 8); for (let m = 1; m < h; m++) { const u = lerp(b, e, m / h), z = q * (.9 + .24 * Math.sin(PI * m / h)); c.line([Math.cos(u) * z * .97, Math.sin(u) * z * .97, Math.cos(u) * z * .8, Math.sin(u) * z * .8], .55, 0, .8); } } }
    for (let i = 0; i < 3; i++) leaf(c, 0, 0, a + i * TAU / 3, 0, 0, false), c.ops.pop(), c.ops.pop(), c.at(Math.sin(a + i * 2.09) * .84, -Math.cos(a + i * 2.09) * .84, a + i * 2.09), c.line(petal(.26, .1), .9), c.up();
  },
  function kaanta(c, r) { // thorns
    const d = r() < .5 ? -1 : 1, S = bez(-.1 * d, .95, .75 * d, .35, -.7 * d, -.2, .12 * d, -.95, 30); c.line(S, 1.9, .3, .5); const n = c.fits(1.9, 7, 6, 11);
    for (let i = 1; i < n; i++) { const j = Math.round(i / n * 29) * 2, x = S[j], y = S[j + 1], a = Math.atan2(S[j + 3] - y || -.01, S[j + 2] - x), s = i % 2 ? 1 : -1, l = .46 * Math.sin(PI * (i / n * .8 + .12)), b = a + s * 1.05; const X = x + Math.cos(b) * l, Y = y + Math.sin(b) * l; c.fill([x + Math.cos(a) * l * .22, y + Math.sin(a) * l * .22, X, Y, x - Math.cos(a) * l * .22, y - Math.sin(a) * l * .22]); c.line([x, y, lerp(x, X, .6), lerp(y, Y, .6), X + Math.cos(a) * l * .3, Y + Math.sin(a) * l * .3], 1, 0, .6); c.dot(X + Math.cos(b - s * .9) * .13, Y + Math.sin(b - s * .9) * .13, .9); }
    c.line(arc(0, 0, .98, .75, 2.4), .6); c.line(arc(0, 0, .98, .75 + PI, 2.4 + PI), .6);
  },
  function kanwal(c, r) { // lotus
    const n = 7 + 2 * (r() * 2 | 0); for (const [k, s] of [[n + 1, .98], [n, .74]]) for (let i = 0; i < k; i++) { const u = (i / (k - 1) - .5) * 2, a = u * 1.5; c.at(0, .42, a); const l = s * (1.28 - .32 * Math.abs(u)); c.line(petal(l, l * .19, .9, 8), 1.05, .08, .08); const h = c.fits(l * .5, 3.2, 1, 9); if (s < .9) for (let j = 1; j < h; j++) { const y = -l * lerp(.2, .8, j / h), w = l * .13 * Math.sin(PI * j / h * .8 + .3); c.line([-w, y, 0, y - w * .7, w, y], .55, .2, .2); } else c.dot(0, -l * .84, .8); c.up(); }
    for (const s of [-1, 1]) { tendril(c, s * .1, .5, s > 0 ? .5 : PI - .5, .2, s); } c.line([-.5, .52, 0, .62, .5, .52], 1.2); for (let i = -2; i <= 2; i++) c.dot(i * .15, .74 - Math.abs(i) * .03, 1.1 - Math.abs(i) * .2);
  },
  function kundli(c, r) { // a coil: what happened, wound up
    const d = r() < .5 ? -1 : 1, a = r() * TAU, T = c.fits(.72, 4.2, 2, 6), S = spiral(0, 0, .72, .03, a, d * T); c.line(S, 1.25, .06, .4); const n = c.fits(TAU * .72, 5.2, 12, 34);
    for (let i = 0; i < n; i++) { const b = i / n * TAU, x = Math.cos(b), y = Math.sin(b), q = .76; c.line(arc(x * (q + .03), y * (q + .03), PI * q / n * .96, b - PI / 2, b + PI / 2, 6), .8, .1, .1); if (n < 40) c.dot(x * .96, y * .96, i % 2 ? .7 : 1.1); }
    const h = T * 16; for (let i = 0; i < h; i++) { const t = i / h * .8, u = a + d * T * TAU * t, q = lerp(.72, .03, t), g = .69 / T * .62; if (q > g * 1.6 && g > c.w * 1.6) c.line([Math.cos(u) * (q - c.w * .5), Math.sin(u) * (q - c.w * .5), Math.cos(u + d * .12) * (q - g), Math.sin(u + d * .12) * (q - g)], .5, 0, .7); }
  },
  function phool(c, r) { // eight petals, one half of each filled
    const n = 6 + 2 * (r() * 2 | 0), o = r() < .5 ? 0 : .5; for (let i = 0; i < n; i++) { c.at(0, 0, (i + .5) / n * TAU); c.at(0, -.34); c.line(petal(.62, .8 / n, .9, 6), .8); c.up().up(); }
    for (let i = 0; i < n; i++) { c.at(0, 0, (i + o * 0) / n * TAU); c.at(0, -.22); const P = petal(.72, 1.5 / n, .8, 9), l = P.length; c.line(P, 1.25, .08, .08); c.fill([0, 0, ...P.slice(l / 2), 0, 0]); const h = c.fits(.6, 3.4, 1, 9); for (let j = 1; j < h; j++) { const t = j / h * .8, w = 1.15 / n * Math.sin(PI * t ** .8); c.line([0, -.72 * t - .05, -w, -.72 * t - .1], .55, 0, .5); } c.up().up(); }
    c.line(arc(0, 0, .2, 0, TAU, 14), 1.1, 0, 0); c.line(spiral(0, 0, .13, .0, 0, 1.4), .9);
  },
  function patta(c, r) { // one long leaf with two curls under it
    const b = (r() - .5) * .5; c.at(0, 0, b); c.at(0, .72); c.line(petal(1.66, .56, .78, 14), 1.4, .06, .06); c.line(petal(1.42, .43, .78, 12), .65, .1, .1); c.line(bez(0, .2, .06, -.4, -.06, -1, 0, -1.4), 1, .1, .4); const n = c.fits(1.3, 4.2, 4, 13); for (let i = 1; i < n; i++) { const t = i / n * .84 + .04, q = .4 * Math.sin(PI * t ** .78); for (const s of [-1, 1]) c.line(bez(0, -1.36 * t, s * q * .3, -1.36 * t - .1, s * q * .7, -1.36 * t - .12, s * q * .96, -1.36 * t - .2, 5), .7, 0, .35); } c.up();
    for (const s of [-1, 1]) { tendril(c, s * .04, .86, s > 0 ? -.25 : PI + .25, .22, -s); c.dot(s * .62, .4, 1); c.dot(s * .72, .22, .8); c.dot(s * .76, .04, .6); } c.up();
  },
  function mor(c, r) { // a peacock, for a person
    const d = r() < .5 ? -1 : 1; c.at(0, 0, 0, 1, d); const nf = c.fits(1.6, 9, 5, 9);
    for (let i = 0; i < nf; i++) { const a = lerp(-.35, 1.55, i / (nf - 1)); c.at(.02, .42, a); const l = 1.12 - .12 * Math.abs(i / (nf - 1) - .4); c.line([0, -.3, .02, -l * .7], .6, 0, .2); c.at(0, -l * .66); c.line(petal(l * .34, .1, 1.1, 6), .95); c.dot(0, -l * .22, 1.3); c.up().up(); }
    const body = [...bez(-.02, .78, .42, .74, .42, .2, .02, .22, 9), ...bez(-.12, .1, -.42, -.12, -.12, -.42, -.36, -.62, 9).slice(2), ...bez(-.52, -.72, -.68, -.5, -.56, -.44, -.46, -.46, 5), ...bez(-.44, -.3, -.7, -.08, -.62, .72, -.02, .78, 10)]; c.line(body, 1.35, .04, .04);
    c.fill([-.62, -.56, -.82, -.44, -.58, -.46]); c.dot(-.5, -.57, 1); for (let i = 0; i < 3; i++) { const a = -PI / 2 + (i - 1) * .4 - .15; c.line([-.42, -.66, -.42 + Math.cos(a) * .24, -.66 + Math.sin(a) * .24], .6, 0, 0); c.dot(-.42 + Math.cos(a) * .27, -.66 + Math.sin(a) * .27, 1); }
    c.line(spiral(-.06, .48, .2, .01, .4, -c.fits(.2, 3.2, 1, 3)), .9); const h = c.fits(.7, 3.6, 2, 9); for (let i = 0; i < h; i++) { const t = i / h, y = lerp(.12, -.36, t), x = -.3 + .04 * Math.sin(t * 5); c.line([x - .11, y, x, y + .05, x + .1, y], .6); } c.up();
  },
  function boota(c, r) { // a diamond of dots and four small petals
    const k = .9; for (let i = 0; i < 4; i++) { c.at(0, 0, i * PI / 2); c.line(bez(0, -k, .1, -.5, .5, -.1, k, 0, 9), 1.2, .1, .1); c.line(bez(0, -k * .78, .1, -.4, .4, -.1, k * .78, 0, 8), .6, .1, .1); leaf(c, 0, -.1, 0, .5, .15, c.w < .05); c.dot(.27, -.27, 1.3); c.dot(.6, -.6, 1.2); c.dot(.44, -.72, .7); c.dot(.72, -.44, .7); c.up(); } c.dot(0, 0, 1.5);
  },
  function jaali(c, r) { // a window: jaal behind an arch
    const X = y => y > -.1 ? .68 : .68 * Math.sqrt(Math.max(0, 1 - ((-.1 - y) / .82) ** 1.7)), A = []; for (let i = 0; i <= 12; i++) { const y = lerp(.86, -.92, i / 12); A.push(-X(y), y); } for (let i = 11; i >= 0; i--) { const y = lerp(.86, -.92, i / 12); A.push(X(y), y); } A.push(-.68, .86); c.line(A, 1.4, .03, .03);
    const n = c.fits(1.36, 5.6, 3, 9), g = 1.36 / n, K = .88; for (const s of [-1, 1]) for (let i = -n * 2; i < n * 2; i++) { const P = []; for (let j = 0; j <= 20; j++) { const y = lerp(.86, -.92, j / 20), x = i * g + s * (y - .86); if (Math.abs(x) < X(y) * K + .04) P.push(x, y); } if (P.length > 4) c.line([P[0], P[1], P[P.length / 4 * 2 & ~1], P[(P.length / 4 * 2 & ~1) + 1], ...P.slice(-2)], .6, 0, 0); }
    if (g > c.w * 4) for (let a = -n; a < n; a++) for (let b = 0; b < n * 2; b++) { const y = .86 - b * g / 2 - g / 2 * 0, x = a * g + (b % 2 ? g / 2 : 0) + g / 2; if (Math.abs(x) < X(y - .05) * .82 && y < .8 && y > -.8) c.dot(x, y - g * 0, .85); }
    c.dot(0, -1.02, 1.2); for (const s of [-1, 1]) c.line(arc(s * .34, .98, .16, s > 0 ? PI : 0, s > 0 ? TAU + .8 : -PI - .8, 8), .8);
  },
];
function motif(item, w, frame = 0) { const c = new Cone(w), r = rng(mixSeed(item.seed, 11)); MOTIFS[typeIndex(item.type)](c, r); return c.ops; }
function bud(kind, w, seed) { // what stands in a seat nobody has taken yet
  const c = new Cone(w), r = rng(seed); if (kind === 1) { c.line(petal(1.5, .42, .8, 12).map((v, i) => i % 2 ? v + .75 : v), 1, .1, .1); c.line([0, .7, 0, -.4], .8, 0, .5); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) c.line([0, .6 - i * .24, s * .14, .5 - i * .24, s * .24, .36 - i * .24], .7, 0, .4); }
  else if (kind === 2) flower(c, 0, 0, .62, 6, 0); else { c.line(arc(0, 0, .5, 0, TAU, 18), .9, 0, 0); c.line(spiral(0, 0, .34, 0, r() * TAU, 1.7), .8); for (let i = 0; i < 8; i++) c.dot(Math.cos(i / 8 * TAU) * .7, Math.sin(i / 8 * TAU) * .7, .9); } return c.ops;
}

// ---------- the hand: rounded cones melted together, so the webs between the fingers come out by themselves
const FINGERS = [[-.47, .1, -.98, -.56, .165, .118], [-.33, -.42, -.52, -1.3, .15, .108], [-.06, -.5, -.1, -1.52, .155, .11], [.2, -.45, .32, -1.36, .148, .106], [.43, -.28, .68, -.98, .13, .092]];
const cap = (x, y, [ax, ay, bx, by, r0, r1]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - lerp(r0, r1, t) - .012 * Math.sin(t * PI * 2.6); };
const melt = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
function hand(x, y) { let d = cap(x, y, [-.16, -.16, -.1, .34, .37, .36]); d = melt(d, cap(x, y, [.18, -.12, .14, .4, .34, .29]), .1); d = melt(d, cap(x, y, [.0, .5, .03, 3.4, .3, .5]), .2); d = melt(d, cap(x, y, [-.3, .22, -.42, .02, .2, .17]), .12); for (const f of FINGERS) d = melt(d, cap(x, y, f), .055); return d; }
const handPlans = new Map(); let handLine = null;
function handSeats(n) { // the biggest free spot first, then the next, then the gaps between. A very full hand is worked finer.
  const fine = n <= 330 ? 0 : n <= 900 ? 1 : 2, Q = [92, 104, 116][fine], X0 = 1.22, Y0 = 1.72, w = Math.ceil(2.12 * Q), h = Math.ceil(2.86 * Q), top = [.125, .064, .036][fine]; let plan = handPlans.get(fine);
  if (!plan) { const D = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i / Q - X0, y = j / Q - Y0; let v = -hand(x, y) - .024; for (const f of FINGERS) v = Math.min(v, Math.hypot(x - f[2], y - f[3]) - f[5] * 1.95); D[j * w + i] = Math.min(v, 1.1 - y); } handPlans.set(fine, plan = { D, S: [] }); }
  const { D, S } = plan; while (S.length < n) {
    let b = 0, bi = -1; for (let i = 0; i < D.length; i++) if (D[i] > b) { b = D[i]; bi = i; } if (bi < 0 || b < .003) { const p = S[(S.length * 7) % Math.max(1, S.length - 1)], a = S.length * 2.4; S.push([p[0] + Math.cos(a) * p[2] * .6, p[1] + Math.sin(a) * p[2] * .6, Math.max(.008, p[2] * .4)]); continue; }
    const x = bi % w / Q - X0, y = (bi / w | 0) / Q - Y0, r = Math.min(b, S.length ? top : .27), gap = S.length ? Math.min(.012, r * .12) : .066, m = r * 2 + .3; S.push([x, y, r]);
    for (let j = Math.max(0, Math.floor((y - m + Y0) * Q)); j < Math.min(h, (y + m + Y0) * Q); j++) for (let i = Math.max(0, Math.floor((x - m + X0) * Q)); i < Math.min(w, (x + m + X0) * Q); i++) { const q = Math.hypot(i / Q - X0 - x, j / Q - Y0 - y) - r - gap; if (q < D[j * w + i]) D[j * w + i] = q; }
  } return S;
}
function handEdge() { if (handLine) return handLine; const P = []; let x = -.42, y = 2.7, a = -PI / 2; const go = (x, y) => { for (let k = 0; k < 6; k++) { const e = .002, d = hand(x, y), gx = (hand(x + e, y) - d) / e, gy = (hand(x, y + e) - d) / e, l = gx * gx + gy * gy || 1; x -= gx * d / l; y -= gy * d / l; } return [x, y]; }; for (let i = 0; i < 2200; i++) { [x, y] = go(x, y); P.push(x, y); const e = .002, gx = hand(x + e, y) - hand(x - e, y), gy = hand(x, y + e) - hand(x, y - e), l = Math.hypot(gx, gy) || 1; x += -gy / l * .012; y += gx / l * .012; if (i > 30 && y > 2.7) break; } return handLine = P; }

// ---------- rings of the mandala, in units where one motif is about 2 across
// Rings widen as they go out and every third one is a grand one, so six hundred motifs still have a big, a middle and a small.
const RINGS = []; const ring = k => { while (RINGS.length <= k) { const i = RINGS.length, p = RINGS[i - 1], s = (1 + i * .075) * (i % 3 === 2 ? 1.5 : 1), inn = p ? p.out + p.s * .36 + s * .36 : 1.94, R = inn + s * 1.12; RINGS.push({ s, R, out: R + s * 1.12, n: 4 * Math.max(2, Math.round(TAU * R / (2.16 * s) / 4)), base: p ? p.base + p.n : 0 }); } return RINGS[k]; };
const ringN = k => ring(k).n, seam = k => k ? ring(k - 1).out + ring(k - 1).s * .36 : 1.58;
const HENNA = { fresh: [201, 92, 40], deep: [112, 28, 18], darkFresh: [222, 118, 62], darkDeep: [176, 52, 34] };

class Mehndi extends World {
  constructor(cv, ctx) { super(cv, ctx, { layout: 'mandala', finish: 'age', ink: 'one', corners: true }); }
  changed(k) { this.dirty = k.includes('layout') ? 'plan' : this.dirty === 'plan' ? 'plan' : 'bake'; if (k.includes('layout')) this.seat.clear(); }
  // ---- where things go
  plan() {
    const { W, H, items } = this, L = this.opt.layout, n = items.length, m = Math.min(W, H); if (this.seatL !== L) { this.seat.clear(); this.seatL = L; }
    this.taken = new Map(); for (const [id, s] of this.seat) this.taken.set(s, id); for (const i of items) if (!this.seat.has(i.id)) this.give(i);
    const top = n ? Math.max(...this.seat.values()) + 1 : 0; this.cap = top;
    if (L === 'mandala') { this.rings = Math.max(W < 420 && H < 420 ? 1 : 2, this.ringOf(Math.max(0, top - 1))[0] + 1); const e = ring(this.rings - 1), R = e.out + e.s * 1.35; this.u = Math.min(W, H) * .5 * (m < 420 ? .97 : .945) / R; this.R = R; this.cx = W / 2; this.cy = H / 2; }
    else if (L === 'vine') { const as = clamp(W / H, .6, 1.7) ** .3; this.sx = as; this.sy = 1 / as; if (this.vs !== as) { this.vs = as; this.V = null; } const need = Math.max(8, top); this.th = this.vineAt(need + 3).th; const r = this.vineR(this.th) + 2.6; this.u = Math.min(W / (2 * r * this.sx), H / (2 * r * this.sy), m / 9.5); this.cx = W / 2; this.cy = H / 2; let far = need; while (far < 2600) { const p = this.vineAt(far); if (p.r * this.u > Math.hypot(W / 2 / this.sx, H / 2 / this.sy) + this.u * 2) break; far++; } this.far = far; }
    else { this.u = Math.min(H / 3.2, W / 2.02); this.cx = W / 2 + .12 * this.u; this.cy = Math.max(1.71 * this.u, H - 2.5 * this.u); this.S = handSeats(Math.max(260, Math.ceil(top * 1.15))); }
    this.kept = this.cap;
  }
  ringOf(s) { let k = 0; while (s >= ringN(k)) { s -= ringN(k); k++; } return [k, s]; }
  give(i) { // the next ring is filled by chance, so it stays balanced; vine and hand grow outward in order
    if (this.opt.layout !== 'mandala') { let s = 0; while (this.taken.has(s)) s++; this.seat.set(i.id, s); this.taken.set(s, i.id); return s; }
    let base = 0; for (let k = 0; ; k++) { const n = ringN(k); let free = 0; for (let j = 0; j < n; j++) if (!this.taken.has(base + j)) free++; if (free) { let j = mixSeed(i.seed, typeIndex(i.type) + 3) % n; const step = [5, 7, 11, 13, 17].find(p => n % p) || 1; while (this.taken.has(base + j)) j = (j + step) % n; this.seat.set(i.id, base + j); this.taken.set(base + j, i.id); return base + j; } base += n; }
  }
  admit(fresh) { for (const i of fresh) { const s = this.give(i), L = this.opt.layout; if (L === 'mandala' ? this.ringOf(s)[0] >= this.rings : L === 'vine' ? s >= Math.max(8, this.cap) + 2 : !this.S[s]) return false; } return true; }
  vineR(th) { return .55 + th * .9; }
  vineAt(s) { // seats lie at equal steps along the spiral, on alternating sides
    const V = this.V ||= []; let th = V.length ? V[V.length - 1].th : 2.2; while (V.length <= s) { const i = V.length, r = this.vineR(th); if (i) th += 1.36 * (1 + 1.3 / r) / Math.hypot(r, .9); const q = this.vineR(th), a = th - 1.2, side = i % 2 ? 1 : -1, X = Math.cos(a) * q * this.sx, Y = Math.sin(a) * q * this.sy; let nx = Math.cos(a) / this.sx, ny = Math.sin(a) / this.sy; const l = Math.hypot(nx, ny); nx /= l; ny /= l; V.push({ th, r: q, a, side, nx, ny, x: X + nx * side * 1.46, y: Y + ny * side * 1.46 }); } return V[s];
  }
  place(s) { // {x, y, r: size of one unit in px, a: turn}
    const L = this.opt.layout, u = this.u; if (L === 'mandala') { const [k, j] = this.ringOf(s), a = (j + (k % 2 ? .5 : 0)) / ringN(k) * TAU - PI / 2, R = ring(k).R * u; return { x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, r: u * ring(k).s * .98, a: a + PI / 2, k }; }
    if (L === 'vine') { const p = this.vineAt(s); return { x: this.cx + p.x * u, y: this.cy + p.y * u, r: u * 1.2, a: Math.atan2(p.side * p.ny, p.side * p.nx) + PI / 2 }; }
    const [x, y, r] = this.S[s], a = s ? this.lean(x, y) : 0; return { x: this.cx + x * u, y: this.cy + y * u, r: r * u, a };
  }
  lean(x, y) { let b = 1e9, a = 0; for (const f of FINGERS) { const d = cap(x, y, f); if (d < b) { b = d; a = Math.atan2(f[3] - f[1], f[2] - f[0]) + PI / 2; } } return b < .04 ? a : Math.atan2(y + .05, x) + PI / 2; }
  wide(r) { return clamp(.036 * r, .55, 2.1) / r; }
  // ---- colour
  hue(item) { const C = this.C, k = this.opt.ink; if (k === 'henna') return null; return k === 'types' ? C.types[typeIndex(item.type)] : C.ink; }
  tone(item) {
    const C = this.C, age = this.opt.finish === 'paste' ? 0 : clamp(item.age ?? 1), wet = this.opt.finish === 'paste' ? 1 : this.opt.finish === 'stain' ? 0 : 1 - smooth(.05, .32, age); let paste, stain;
    if (this.opt.ink === 'henna') { paste = C.dark ? [196, 104, 62] : [74, 30, 18]; stain = C.dark ? mix(HENNA.darkFresh, HENNA.darkDeep, age) : mix(HENNA.fresh, HENNA.deep, age); }
    else { const h = this.hue(item); paste = this.opt.ink === 'one' && this.opt.finish === 'age' ? C.types[0] : h; stain = mix(C.ground, h, lerp(.7, .96, age)); if (contrast(stain, C.ground) < 2) stain = h; }
    return { col: mix(stain, paste, wet), wet, light: C.dark ? mix(paste, [255, 255, 255], .75) : mix(paste, [255, 255, 255], .62) };
  }
  lineInk(k = .5) { const C = this.C; return this.opt.ink === 'henna' ? mix(C.ground, C.dark ? HENNA.darkFresh : HENNA.fresh, k + .16) : mix(C.ground, C.ink, k); }
  put(g, path, T, r) { // stain soaks out a little; paste stands up and catches the light
    const w = this.wide(r); if (T.wet < 1 && r > 26) { g.lineWidth = w * .7; g.lineJoin = 'round'; g.strokeStyle = css(T.col, .2 * (1 - T.wet)); g.stroke(path.body); }
    if (T.wet > .02 && r > 9) { g.save(); g.translate(w * .34, w * .5); g.fillStyle = css(this.C.dark ? [0, 0, 0] : mix(this.C.ground, [60, 40, 30], .6), .6 * T.wet); g.fill(path.body); g.restore(); }
    g.fillStyle = css(T.col); g.fill(path.body); if (T.wet > .02 && r > 9) { g.fillStyle = css(T.light, .85 * T.wet); g.fill(path.shine); }
  }
  draw(g, item, p = 1, grow = 1, alpha = 1) { const s = this.place(this.seat.get(item.id)), r = s.r * grow; g.save(); g.globalAlpha = alpha; g.translate(s.x, s.y); g.rotate(s.a); g.scale(r, r); const T = this.tone(item), path = trace(motif(item, this.wide(s.r)), p, T.wet > .02 && r > 9); this.put(g, path, T, r); g.restore(); return path.tip && p < 1 ? [s.x + (Math.cos(s.a) * path.tip[0] - Math.sin(s.a) * path.tip[1]) * r, s.y + (Math.sin(s.a) * path.tip[0] + Math.cos(s.a) * path.tip[1]) * r] : null; }
  // ---- the picture
  bake(g) {
    const { C, W, H } = this; g.fillStyle = css(C.ground); g.fillRect(0, 0, W, H); const L = this.opt.layout; this[L](g);
    for (const i of this.items) if (!this.arrive.has(i.id)) this.draw(g, i); paper(g, W, H, this.dpr, C, { amount: .9, scratches: W > 420 }); this.baked = new Set(this.items.filter(i => !this.arrive.has(i.id)).map(i => i.id));
  }
  strokes(g, ops, col, x, y, a, r, alpha = 1) { g.save(); g.translate(x, y); g.rotate(a); g.scale(r, r); g.fillStyle = css(col, alpha); inkIn(g, ops); g.restore(); }
  mandala(g) {
    const { u, cx, cy, W, H } = this, w = clamp(.03 * u, .5, 1.7) / u, c = new Cone(w), quiet = new Cone(w);
    // the heart of it
    c.line(spiral(0, 0, .42, .02, 0, 2.5), 1.1); c.line(arc(0, 0, .5, 0, TAU, 40), 1.2, 0, 0); for (let i = 0; i < 16; i++) { c.at(0, 0, i / 16 * TAU); c.at(0, -.52); c.line(petal(.46, .1, .9, 7), 1); c.dot(0, -.2, 1); c.up().up(); } for (let i = 0; i < 16; i++) { c.at(0, 0, (i + .5) / 16 * TAU); c.at(0, -.78); c.line(petal(.62, .16, .8, 8), 1); if (c.fits(.4, 3) > 3) for (let j = -1; j <= 1; j++) c.line([j * .04, -.1, j * .07, -.38 + Math.abs(j) * .06], .6, 0, .6); c.up().up(); }
    if (this.opt.corners && Math.min(W, H) > 340) this.corners(g);
    for (let k = 1; k < this.rings; k++) this.band(c, seam(k), k, false, (ring(k).s + ring(k - 1).s) / 2); this.band(c, seam(this.rings), this.rings, true, ring(this.rings - 1).s);
    // the ground each ring is worked on: solid, hatched or stippled around the frames
    for (let k = 0; k < this.rings; k++) {
      const { n, R, s } = ring(k), half = PI * R / n / s * .97, off = k % 2 ? .5 : 0, shape = [], kind = k % 3; if (kind === 0) shape.push(...bez(0, 1.1, -half * .7, 1.08, -half * 1.3, -.2, -.3, -.92, 12), ...bez(-.2, -.98, -.08, -1.04, -.04, -1.1, 0, -1.2, 5)); else if (kind === 1) shape.push(...arc(0, 0, 1.03, PI / 2, PI * 1.5, 20)); else shape.push(...petal(2.3, half, .8, 14).slice(0, 30).map((v, i) => i % 2 ? v + 1.12 : v));
      const P = [...shape]; for (let i = shape.length - 2; i >= 0; i -= 2) P.push(-shape[i], shape[i + 1]);
      const ground = new Path2D(), lo = R - s * 1.1, hi = R + s * 1.1; ground.arc(0, 0, hi, 0, TAU); ground.closePath(); ground.moveTo(lo, 0); ground.arc(0, 0, lo, 0, TAU); ground.closePath();
      for (let j = 0; j < n; j++) { const a = (j + off) / n * TAU; quiet.at(0, 0, a); quiet.at(0, -R, 0, s); const Q = quiet.tr(P); ground.moveTo(Q[0], Q[1]); for (let i = 2; i < Q.length; i += 2) ground.lineTo(Q[i], Q[i + 1]); ground.closePath(); quiet.line(P, .9, 0, 0); quiet.up().up(); const g2 = PI / n; quiet.at(0, 0, a + g2); quiet.at(0, -R, 0, s); if (kind === 1) for (const q of [-1, 1]) { quiet.at(0, q * .98, q > 0 ? 0 : PI); quiet.line(petal(.42, .13, .8, 7), .9); quiet.dot(0, -.55, 1.3); quiet.up(); } else { quiet.at(0, -1.04, PI); quiet.line(petal(.62, .2, .8, 8), .9); quiet.line(petal(.44, .1, .8, 6), .6); quiet.dot(0, -.76, 1.5); quiet.dot(0, -.9, 1); quiet.up(); if (kind === 2) quiet.dot(0, .95, 1.3); } quiet.up().up(); }
      g.save(); g.translate(cx, cy); g.scale(u, u); if (kind === 1) { g.fillStyle = css(this.lineInk(.15)); g.fill(ground, 'evenodd'); } g.clip(ground, 'evenodd'); const h = new Path2D(), gap = Math.max(.085 * s, 3.1 / u);
      if (kind === 0) { const q = Math.round(TAU * R / gap); for (let i = 0; i < q; i++) { const a = i / q * TAU; h.moveTo(Math.cos(a) * lo, Math.sin(a) * lo); h.lineTo(Math.cos(a) * hi, Math.sin(a) * hi); } } else for (let r = lo + gap; r < hi; r += gap) { h.moveTo(r, 0); h.arc(0, 0, r, 0, TAU); }
      g.lineWidth = clamp(gap * .26, .5 / u, 1 / u); g.strokeStyle = css(this.lineInk(kind === 1 ? .3 : .34)); if (kind === 2) g.setLineDash([g.lineWidth * 1.4, gap]); g.stroke(h); g.restore();
    }
    this.strokes(g, c.ops, this.lineInk(.72), cx, cy, 0, u); this.strokes(g, quiet.ops, this.lineInk(.5), cx, cy, 0, u);
    for (let s = 0, k = 0; k < this.rings; k++) for (let j = 0; j < ringN(k); j++, s++) if (!this.taken.has(s)) { const p = this.place(s); this.strokes(g, bud(1 + k % 3, this.wide(p.r) * .8, s + 1), this.lineInk(.36), p.x, p.y, p.a, p.r); }
  }
  band(c, R0, k, last = false, z = 1) {
    const R = R0 / z; c.at(0, 0, 0, z); const line0 = c.w; c.w = line0; 
    const lines = [-.3, .3]; for (const o of lines) { c.line(arc(0, 0, R + o, 0, TAU, Math.max(48, R * 14 | 0)), 1.3, 0, 0); } c.line(arc(0, 0, R + .3 + c.w * 2.4, 0, TAU, Math.max(48, R * 14 | 0)), .6, 0, 0);
    const n = 4 * Math.round(TAU * R / (.52) / 4); if (k % 4 === 0) for (let i = 0; i < n; i++) { const a = i / n * TAU; c.line(arc(Math.cos(a) * (R - .26), Math.sin(a) * (R - .26), .235, a - PI / 2, a + PI / 2, 8), 1, 0, 0); c.dot(Math.cos(a) * (R - .16), Math.sin(a) * (R - .16), 1.5); c.dot(Math.cos(a + PI / n) * (R + .14), Math.sin(a + PI / n) * (R + .14), 1.1); }
    else if (k % 4 === 1) { const q = Math.min(n * 3, Math.round(TAU * R / (c.w * 3.6))); for (let i = 0; i < q; i++) { const a = i / q * TAU, b = a + .3 / R; c.line([Math.cos(a) * (R - .27), Math.sin(a) * (R - .27), Math.cos((a + b) / 2 + .03 / R) * R, Math.sin((a + b) / 2 + .03 / R) * R, Math.cos(b) * (R + .27), Math.sin(b) * (R + .27)], .8, .2, .2); } }
    else if (k % 4 === 2) for (let i = 0; i < n; i++) { const a = i / n * TAU, h = PI / n; for (const s of [-1, 1]) c.line([Math.cos(a) * (R - .27 * s), Math.sin(a) * (R - .27 * s), Math.cos(a + h * 2) * (R + .27 * s), Math.sin(a + h * 2) * (R + .27 * s)], .8, 0, 0); c.dot(Math.cos(a) * R, Math.sin(a) * R, 1.3); }
    else { const P = []; for (let i = 0; i <= n * 8; i++) { const a = i / n / 8 * TAU, q = R + .13 * Math.sin(a * n / 2); P.push(Math.cos(a) * q, Math.sin(a) * q); } c.line(P, 1.1, 0, 0); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, s = i % 2 ? 1 : -1; c.at(Math.cos(a) * (R + s * .1), Math.sin(a) * (R + s * .1), a + (s > 0 ? -.2 : PI + .2)); c.fill(petal(.27, .085, .8, 6).map((v, j) => j % 2 ? v + .13 : v)); c.up(); } }
    if (last) { const m = 4 * Math.round(TAU * R / 1.1 / 4); for (let i = 0; i < m; i++) { c.at(0, 0, i / m * TAU); c.at(0, -R - .36); c.line(bez(-.5, 0, -.42, -.42, .42, -.42, .5, 0, 9), 1.1, 0, 0); c.line(bez(-.34, 0, -.28, -.26, .28, -.26, .34, 0, 7), .7, 0, 0); c.dot(0, -.1, 1.4); c.dot(0, -.46, 1.5); c.up(); c.at(0, 0, PI / m); c.at(0, -R - .42); c.line([0, 0, 0, -.42], .7, 0, 0); c.line(petal(.3, .07, .9, 6).map((v, j) => j % 2 ? v - .36 : v), 1); c.dot(0, -.78, 1); c.dot(0, -.9, .6); c.up().up().up(); } }
    c.up();
  }
  corners(g) { // a quarter of the same thing in each corner, faint, the way a dupatta does it
    const { W, H } = this, big = Math.max(W, H), side = Math.min(W, H), r = Math.min(big * .33, side * .45, (Math.hypot(W, H) / 2 - side * .5) * 1.04); if (r < 60) return; const u = r / 7.6, w = clamp(.03 * u, .5, 1.3) / u, c = new Cone(w);
    this.band(c, 2.1, 1); this.band(c, 4.55, 0); this.band(c, 6.5, 3, true); for (let i = 0; i < 16; i++) { c.at(0, 0, (i + .5) / 16 * TAU); c.at(0, -3.35); c.at(0, .1, 0, .84); if (i % 2) MOTIFS[0](c, rng(4 + i % 4)); else MOTIFS[6](c, rng(9)); c.up().up().up(); } for (let i = 0; i < 32; i++) { c.at(0, 0, i / 32 * TAU); c.at(0, -5.05); c.line(petal(1, .42, .8, 9), 1); c.line(petal(.72, .24, .8, 7), .6); c.dot(0, -.3, 1.2); c.up().up(); } for (let i = 0; i < 16; i++) { c.at(0, 0, i / 16 * TAU); c.line(petal(1.7, .3, .8, 9), 1); c.up(); }
    const path = trace(c.ops).body; for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { g.save(); g.translate(x, y); g.scale(u, u); g.fillStyle = css(this.lineInk(.24)); g.fill(path); g.restore(); }
  }
  vine(g) {
    const { u, cx, cy, sx, sy } = this, w = clamp(.036 * u, .6, 2) / u, c = new Cone(w), q = new Cone(w), last = this.vineAt(this.far), P = []; const pt = (r, a) => [Math.cos(a) * r * sx, Math.sin(a) * r * sy];
    for (let th = .2; th < last.th; th += .05 + .09 / (1 + th * .2)) P.push(...pt(this.vineR(th), th - 1.2)); for (let i = 0; i < P.length - 2; i += 118) c.line(P.slice(i, i + 122), 2.2, i ? 0 : .3, 0); for (let i = 60; i < P.length - 2; i += 118) for (const o of [-.1, .1]) { const Q = P.slice(i, i + 122).map((v, j, A) => { const m = j & ~1, n = Math.min(m + 2, A.length - 2), l = Math.max(2, n), dx = A[l] - A[l - 2], dy = A[l + 1] - A[l - 1], d = Math.hypot(dx, dy) || 1; return v + (j % 2 ? dx : -dy) / d * o; }); c.line(Q, .8, 0, 0); } c.line(spiral(...pt(this.vineR(.2), -1), .3, .02, 2, 1.6), 1.6, 0, .4);
    for (let s = 0; s < this.far; s++) { // at each seat: a stalk, a leaf on the far side, a curl, and dots running out into the gap
      const v = this.vineAt(s), h = v.side, on = this.taken.has(s), C = on || s < this.cap + 1 ? c : q, turn = Math.atan2(h * v.ny, h * v.nx) + PI / 2; C.at(v.x - v.nx * h * 1.46, v.y - v.ny * h * 1.46, turn, 1, 1);
      C.line(bez(-.62 * h, .02, -.3 * h, -.06, 0, -.06, 0, -.34, 8), 1.2, 0, .1); leaf(C, .06 * h, .06, PI - .7 * h, 1.05, .27, true); leaf(C, .06 * h, .06, PI + .35 * h, .62, .16, false); leaf(C, .75 * h, -.06, .55 * h, .74, .19, false); leaf(C, .85 * h, -.02, 1.12 * h, .5, .13, true); tendril(C, -.4 * h, .06, PI / 2 + .3 * h, .22, -h);
      for (let i = 0; i < 4; i++) C.dot(1.36 * h, -.95 - i * .24, 2 - i * .3); for (let i = -2; i <= 2; i++) C.dot(i * .2, -2.72 - .05 * (2 - Math.abs(i)), 1.5 - Math.abs(i) * .35); C.up();
      if (!on) { q.at(v.x, v.y, turn, 1.3); q.ops.push(...bud(1 + s % 3, w / 1.3, s).map(o => o.r ? { r: o.r * 1.3, ...(([x, y]) => ({ x, y }))(q.tr([o.x, o.y])) } : { ...o, P: q.tr(o.P), w: o.w * 1.3 })); q.up(); } }
    this.strokes(g, q.ops, this.lineInk(.27), cx, cy, 0, u); this.strokes(g, c.ops, this.lineInk(.62), cx, cy, 0, u);
  }
  hand(g) {
    const { u, cx, cy, W, H, C } = this, E = handEdge(); g.save(); g.translate(cx, cy); g.scale(u, u);
    // the skin is a photocopy: dots that swell where the hand turns away from the light
    const step = clamp(u / 74, 3.1, 5) / u, skin = this.lineInk(C.dark ? .5 : .4), y1 = (H - cy) / u + .1; let row = 0; g.fillStyle = css(skin, C.dark ? .62 : .5); for (let y = -1.7; y < y1; y += step * .5, row++) { const path = new Path2D(); for (let x = -1.25 + (row % 2) * step / 2; x < 1; x += step) { const d = -hand(x, y); if (d < .004) continue; const round = clamp(d / .2), side = clamp(.5 + x * .5 + .18 * (hand(x + .06, y + .05) - hand(x - .06, y - .05)) / .16); let v = C.dark ? lerp(.62, .16, Math.sqrt(round)) + .2 * (1 - side) * round - .08 : lerp(.72, .2, Math.sqrt(round)); const r = step * .5 * Math.sqrt(clamp(v, .03, .9)); path.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76); } g.fill(path); }
    const w = clamp(.006 * u, .6, 1.8) / u, c = new Cone(w), q = new Cone(w); q.line(E, 1.3, 0, 0);
    // fingertips dipped, the way brides have them, and cuffs at the wrist
    FINGERS.forEach((f, i) => { const a = Math.atan2(f[3] - f[1], f[2] - f[0]), l = Math.hypot(f[2] - f[0], f[3] - f[1]); c.at(f[0], f[1], a + PI / 2); const wd = t => lerp(f[4], f[5], t) - .012; const tip = []; for (let j = 0; j <= 14; j++) { const b = PI + j / 14 * PI; tip.push(Math.cos(b) * wd(1) * .93, -l + Math.sin(b) * wd(1) * .93); } const y = -l + .06; c.fill([-wd(1) * .93, y, ...tip, wd(1) * .93, y, 0, y + .035]); for (const k of [.1, .125]) c.line([-wd(1), -l + k, 0, -l + k + .035, wd(1), -l + k], .9, 0, 0); for (let j = -3; j <= 3; j++) c.dot(j * wd(1) * .27, -l + .155 + .03 * (1 - Math.abs(j) / 3), 1.1); c.up(); });
    this.cuffs = []; for (const [y, k] of [[1.17, 1], [1.31, 0], [1.47, 3], [1.62, 2], [1.77, 1], [1.91, 0], [2.06, 3], [2.21, 2], [2.36, 1], [2.5, 0]]) { let x0 = -.02, x1 = -.02; while (hand(x0, y) < -.012) x0 -= .008; while (hand(x1, y) < -.012) x1 += .008; const Y = x => y + .045 * (1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2), row = (o, m) => { const P = []; for (let j = 0; j <= 16; j++) { const x = lerp(x0, x1, j / 16); P.push(x, Y(x) + o); } c.line(P, m, 0, 0); }; row(-.055, 1.3); row(-.045 + w, .6); row(.055, 1.3); const n = k === 1 ? 44 : 15; for (let j = 0; j < n; j++) { const x = lerp(x0, x1, (j + .5) / n), z = Y(x), s = (x1 - x0) / n; if (k === 1) c.line([x - .02, z + .05, x + .02, z - .05], .8, .2, .2); else if (k === 0) { c.line(arc(x, z + .05, s * .46, PI, TAU, 7), .9, 0, 0); c.dot(x, z + .03, 1.3); c.dot(x + s / 2, z - .02, 1); } else if (k === 3) { c.at(x, z, j % 2 ? .5 : 2.64); c.fill(petal(.075, .02, .8, 6).map((v, i) => i % 2 ? v + .035 : v)); c.up(); } else { for (const q of [-1, 1]) c.line([x - s / 2, z + q * .05, x + s / 2, z - q * .05], .8, 0, 0); c.dot(x + s / 2, z, 1.3); } } }
    // seats still free are pencilled in
    const [x, y, r] = this.S[0]; c.line(arc(x, y, r + .012, 0, TAU, 60), 1.2, 0, 0); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; c.at(x + Math.cos(a) * (r + .014), y + Math.sin(a) * (r + .014), a + PI / 2); c.line(petal(.05, .026, .8, 6), .9); c.up(); }
    for (let s = 0; s < this.S.length; s++) if (!this.taken.has(s)) { const [x, y, r] = this.S[s]; if (r * u < 3) { q.dot(x, y, 1); continue; } q.at(x, y, s ? this.lean(x, y) : 0, r); const W1 = Math.max(this.wide(r * u) * .85, .03); q.ops.push(...bud(1 + s % 3, W1, s).map(o => o.r ? { r: o.r * r, ...(([x, y]) => ({ x, y }))(q.tr([o.x, o.y])) } : { ...o, P: q.tr(o.P), w: o.w * r })); q.up(); }
    g.fillStyle = css(this.lineInk(.5)); inkIn(g, q.ops); g.fillStyle = css(this.lineInk(.84)); inkIn(g, c.ops); g.restore();
  }
  // ---- each frame: the baked picture, a light that moves over it, whatever is being drawn, whatever she touches
  live(g, t, dt, ptr) {
    const { W, H, C } = this; g.drawImage(this.layer, 0, 0, W, H); const done = [];
    for (const [id] of this.arrive) { const item = this.byId.get(id); if (!item) { this.arrive.delete(id); continue; } const p = this.grown(id, t, dt, this.reduced ? .5 : .9); if (p >= 1) { done.push(item); this.arrive.delete(id); this.draw(g, item); continue; } if (this.reduced) this.draw(g, item, 1, 1, p); else { const tip = this.draw(g, item, ease(p)); if (tip) this.cone(g, tip); } }
    if (done.length) { const l = this.layer.getContext('2d'); l.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); for (const i of done) { const s = this.place(this.seat.get(i.id)); l.fillStyle = css(C.ground, .75); l.beginPath(); l.arc(s.x, s.y, s.r * .92, 0, TAU); l.fill(); this.draw(l, i); } }
    if (!this.reduced && W > 1) { const r = Math.min(W, H) * .34, x = ptr?.inside ? ptr.x : this.lx = W / 2 + Math.cos(t * .11) * W * .3, y = ptr?.inside ? ptr.y : H / 2 + Math.sin(t * .163) * H * .3; this.gx = this.gx === undefined || !dt ? x : lerp(this.gx, x, 1 - Math.exp(-dt * 4)); this.gy = this.gy === undefined || !dt ? y : lerp(this.gy, y, 1 - Math.exp(-dt * 4)); this.pool(g, this.layer, this.gx, this.gy, r, C.dark ? .4 : .5, C.dark ? 'lighter' : 'multiply'); }
    for (const [id, v] of this.hv) { const item = this.byId.get(id); if (!item || !this.seat.has(id)) continue; const s = this.place(this.seat.get(id)), big = Math.max(1.12, 46 / s.r * (this.focused?.id === id ? 1 : .8)), k = 1 + (big - 1) * ease(v), r = s.r * k; g.fillStyle = css(C.ground, .94 * v); g.beginPath(); g.arc(s.x, s.y, r * 1.16, 0, TAU); g.fill(); g.strokeStyle = css(this.tone(item).col, v); g.lineWidth = 1.2; g.beginPath(); g.arc(s.x, s.y, r * 1.16, 0, TAU); g.stroke(); const path = trace(motif(item, this.wide(r))); g.save(); g.translate(s.x, s.y); g.rotate(s.a * (1 - v * .0)); g.scale(r, r); const T = this.tone(item); this.put(g, path, { ...T, wet: 1, col: mix(T.col, C.ink, .12) }, r); g.restore(); }
  }
  cone(g, [x, y]) { const s = clamp(Math.min(this.W, this.H) * .07, 22, 64); g.save(); g.translate(x, y); g.rotate(.7); g.fillStyle = css(this.C.ink, .94); g.beginPath(); g.moveTo(0, 0); g.lineTo(-s * .2, -s); g.quadraticCurveTo(0, -s * 1.12, s * .2, -s); g.closePath(); g.fill(); g.strokeStyle = css(this.C.ground, .8); g.lineWidth = 1; g.beginPath(); g.moveTo(-s * .17, -s * .82); g.lineTo(s * .17, -s * .9); g.moveTo(-s * .05, -s * .2); g.lineTo(s * .06, -s * .96); g.stroke(); g.restore(); }
  hit(x, y) {
    if (!this.items.length || !this.u || this.dirty === 'plan') return null; const at = s => { const id = this.taken.get(s); return id ? this.byId.get(id) || null : null; }, L = this.opt.layout;
    if (L === 'mandala') { const dx = x - this.cx, dy = y - this.cy, r = Math.hypot(dx, dy) / this.u; let k = 0; while (k < this.rings && r > seam(k + 1)) k++; if (k >= this.rings || Math.abs(r - ring(k).R) > ring(k).s * 1.15) return null; const n = ringN(k), a = ((Math.atan2(dy, dx) + PI / 2) / TAU + 2) % 1; let j = Math.round(a * n - (k % 2 ? .5 : 0)); j = (j + n) % n; return at(ring(k).base + j); }
    let best = null, bd = 1e9; for (const [s, id] of this.taken) { const p = this.place(s), d = Math.hypot(x - p.x, y - p.y) / (Math.max(p.r, 7) * 1.04); if (d < 1 && d < bd) { bd = d; best = id; } } return best ? this.byId.get(best) || null : null;
  }
  free() { this.taken = null; this.V = null; this.S = null; }
}

export default {
  id: 'mehndi', name: 'Mehndi', line: 'Every memory is a motif in one long night of henna.',
  options: [
    { key: 'layout', label: 'Drawn as', type: 'select', values: [['mandala', 'A mandala'], ['vine', 'A vine in a spiral'], ['hand', 'A full hand']], default: 'mandala' },
    { key: 'finish', label: 'Paste or stain', type: 'select', values: [['age', 'New is wet, old is stain'], ['paste', 'All wet paste'], ['stain', 'All stain']], default: 'age' },
    { key: 'ink', label: 'Ink', type: 'select', values: [['one', 'One ink, new ones loud'], ['types', 'A colour for each kind'], ['henna', 'Real henna']], default: 'one' },
    { key: 'corners', label: 'Corner pieces', type: 'toggle', default: true },
  ],
  create: (canvas, ctx) => new Mehndi(canvas, ctx),
};
