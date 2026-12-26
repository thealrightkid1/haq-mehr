// print.js: paper, ink and damage. Everything is drawn once into a still canvas, so a widget costs nothing while it sits there.
export const TAU = Math.PI * 2;
export const INKS = { acid: '#DFFF1B', blue: '#2B2BE8', red: '#E3211C', bone: '#E9E5DA' }, BLACK = '#0B0B0A', BONE = '#E9E5DA';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.n = () => (f() + f() + f() - 1.5) / 1.5; return f; }
export function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: false })]; }
/** size a canvas on the page to css pixels at this screen's density and hand back its context in css units */
export function stage(c, w, h) { const k = Math.max(1, Math.min(3, devicePixelRatio || 1)); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return g; }
export const trace = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };

// ---------- edges. Each returns points along a side from a to b, pushed inwards (n is the inward normal)
const along = (a, b, step, f) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [-u[1], u[0]], out = []; for (let i = 0; i < n; i++) { const t = i / n * L, q = f(t, L, i, n); for (const [dt, d] of Array.isArray(q) ? q : [[0, q]]) out.push([a[0] + u[0] * (t + dt) + m[0] * d, a[1] + u[1] * (t + dt) + m[1] * d]); } return out; };
export const straight = (a, b) => [a];
/** torn by hand: slow wander, quick fibres, the odd nick */
export function torn(a, b, r, depth = 5) {
  const w = [1, 2.3, 5.1, 11].map((f, i) => [f * r.r(.8, 1.2) * .021, r() * TAU, 1 / (i + 1)]); let nick = 0;
  return along(a, b, 1.6, t => { if (r() < .02) nick = r.r(.2, .8); nick *= .8; return depth * clamp(.5 + .26 * w.reduce((s, k) => s + Math.sin(t * k[0] + k[1]) * k[2], 0) + r.n() * .16 + nick, .02, 1.5); });
}
export const zigzag = (a, b, tooth = 7) => along(a, b, tooth, () => [[0, 0], [tooth / 2, tooth * .55]]);
export function bites(a, b, pitch = 11, R = 3.4) {        // the perforations of a stamp
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / pitch), p = L / n, arc = [];
  for (let i = 0; i <= 8; i++) { const q = Math.PI * i / 8; arc.push([p / 2 - Math.cos(q) * R, Math.sin(q) * R]); }
  return along(a, b, p, () => [[0, 0], ...arc]);
}
export const corners = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export function outline(x, y, w, h, sides) { const c = corners(x, y, w, h); return sides.flatMap((f, i) => f(c[i], c[(i + 1) % 4])); }

// ---------- damage
/** light falling over folds: fine paper tooth plus `folds` sharp creases, as a transparent layer of black and white */
export function relief(w, h, seed, { folds = 5, amp = .3, tooth = .1, reach = 60, full = .4 } = {}) {
  const k = Math.min(2, devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k), [c, g] = sheet(W, H), im = g.createImageData(W, H), D = im.data, r = rng(seed), F = [];
  for (let i = 0; i < folds; i++) { const a = r() * TAU, len = r() < full ? 1e5 : r.r(.18, .5) * Math.max(w, h); F.push([r() * w, r() * h, Math.cos(a), Math.sin(a), len, r.r(.35, 1) * (r() < .5 ? -1 : 1), r.r(.4, 1.2) * reach, r() * TAU]); }
  let s = seed | 1;
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p += 4) {
    s = Math.imul(s ^ s << 13, 1); s ^= s >>> 17; s ^= s << 5; let v = ((s >>> 0) / 4294967296 - .5) * tooth;
    const X = x / k, Y = y / k;
    for (let i = 0; i < F.length; i++) { const f = F[i], dx = X - f[0], dy = Y - f[1], t = dx * f[2] + dy * f[3], d = dy * f[2] - dx * f[3] + Math.sin(t * .045 + f[7]) * 1.6, m = t < 0 ? -t : t; if (m > f[4]) continue; const fade = f[4] > 1e4 ? 1 : 1 - (m / f[4]) ** 2, q = d < 0 ? -d : d; if (q > f[6] * 4) continue; v += f[5] * amp * fade * ((d < 0 ? -.5 : .62) * Math.exp(-q / f[6]) + (q < .8 ? (d < 0 ? -.9 : .9) : 0)); }
    if (v < -.3) v = -.3 + (v + .3) * .15; const o = v > 0 ? 255 : 0; D[p] = D[p + 1] = D[p + 2] = o; D[p + 3] = clamp(v > 0 ? v * .85 : -v) * 255;
  }
  g.putImageData(im, 0, 0); return c;
}
/** ink that did not take: specks, scuffs and scratches cut out of whatever is on this layer */
export function wear(g, w, h, seed, amount = 1) {
  const r = rng(seed), n = w * h / 90 * amount; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000';
  for (let i = 0; i < n; i++) { const s = r() ** 6 * 2.6 + .22; g.globalAlpha = r.r(.35, 1); g.beginPath(); g.ellipse(r() * w, r() * h, s, s * r.r(.35, 1), r() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 1 + w * h / 9000 * amount; i++) { let x = r() * w, y = r() * h, a = r() * TAU; g.globalAlpha = r.r(.4, 1); g.lineWidth = r.r(.25, 1); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += r.n() * .4; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  g.restore();
}
export function scratches(g, w, h, seed, n = 6, colour = 'rgba(233,229,218,.35)') { const r = rng(seed); g.save(); g.strokeStyle = colour; for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h; const a = Math.PI / 2 + r.n() * .5, L = r.r(20, h * .7); g.globalAlpha = r.r(.2, .9); g.lineWidth = r.r(.3, .8); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L / 2 + r.n() * 6, y + Math.sin(a) * L / 2, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } g.restore(); }
export function cross(g, x, y, s = 6) { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke(); }
export function register(g, x, y, s = 6) { cross(g, x, y, s); g.beginPath(); g.arc(x, y, s * .55, 0, TAU); g.stroke(); }

// ---------- pictures
const lum = (D, p) => (.3 * D[p] + .59 * D[p + 1] + .11 * D[p + 2]) / 255;
const parse = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function cover(img, W, H, fit) { const [c, g] = sheet(W, H), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = (fit === 'contain' ? Math.min : Math.max)(W / iw, H / ih); g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k); return [c, g]; }
function edges(L, W, H, r) {                              // how much darker each pixel is than the square around it
  const S = new Float64Array((W + 1) * (H + 1)), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { row += L[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(W, x + r + 1), y1 = Math.min(H, y + r + 1), q = W + 1; out[y * W + x] = (S[y1 * q + x1] - S[y0 * q + x1] - S[y1 * q + x0] + S[y0 * q + x0]) / ((x1 - x0) * (y1 - y0)) - L[y * W + x]; }
  return out;
}
/** dots of ink. `ink`/`paper` are hex, paper null leaves the gaps clear. tone(l, x, y) can bend the picture first. */
export function halftone(img, W, H, { ink = BLACK, paper = null, cell = 5, angle = .6, invert = false, tone = l => l, line = 0, levels = false, fit } = {}) {
  const [c, g] = cover(img, W, H, fit), im = g.getImageData(0, 0, W, H), D = im.data, L = new Float32Array(W * H); for (let i = 0; i < L.length; i++) { const a = D[i * 4 + 3] / 255, l = lum(D, i * 4); L[i] = a * (invert ? 1 - l : l) + 1 - a; }
  if (levels) { const v = []; for (let i = 0; i < L.length; i += 7) if (D[i * 4 + 3] > 200) v.push(L[i]); v.sort((a, b) => a - b); const lo = v[v.length * .03 | 0] ?? 0, hi = v[v.length * .97 | 0] ?? 1; for (let i = 0; i < L.length; i++) if (D[i * 4 + 3] > 3) { const a = D[i * 4 + 3] / 255, q = clamp((L[i] - (1 - a)) / a); L[i] = clamp((q - lo) / Math.max(.05, hi - lo)) * a + (1 - a); } }
  // `line`: anything darker than its surroundings (a vein, an edge) also prints as solid ink, so fine drawing survives the screen
  const E = line ? edges(L, W, H, Math.max(1, Math.round(cell * .55))) : null;
  const A = parse(ink), P = paper && parse(paper), ca = Math.cos(angle) / cell, sa = Math.sin(angle) / cell, soft = 1.1 / cell;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x * ca + y * sa, v = y * ca - x * sa, i0 = Math.round(u), j0 = Math.round(v), cx = clamp(Math.round((i0 * ca - j0 * sa) * cell * cell), 0, W - 1), cy = clamp(Math.round((i0 * sa + j0 * ca) * cell * cell), 0, H - 1);
    const dark = clamp(1 - tone(L[cy * W + cx] * .55 + L[y * W + x] * .45, x / W, y / H)), R = Math.sqrt(dark) * .76, d = Math.hypot(u - i0, v - j0), a = Math.max(clamp((R - d) / soft + .5) * (dark > .015 ? 1 : 0), E ? clamp(E[y * W + x] * line - .25) : 0), p = (y * W + x) * 4;
    if (P) { for (let q = 0; q < 3; q++) D[p + q] = P[q] + (A[q] - P[q]) * a; D[p + 3] = 255; } else { D[p] = A[0]; D[p + 1] = A[1]; D[p + 2] = A[2]; D[p + 3] = a * 255; }
  }
  g.putImageData(im, 0, 0); return c;
}
/** the pin's darkroom */
export function develop(img, W, H, how, seed = 1) {
  if (how === 'dots') return halftone(img, W, H, { ink: BLACK, paper: BONE, cell: Math.max(4, W / 90), tone: l => clamp((l - .5) * 1.25 + .52) });
  const [c, g] = cover(img, W, H), im = g.getImageData(0, 0, W, H), D = im.data, r = rng(seed); let lo = 1, hi = 0;
  if (how === 'copy') { const B = new Uint32Array(64); let n = 0; for (let p = 0; p < D.length; p += 16) { B[Math.min(63, lum(D, p) * 64 | 0)]++; n++; } let s = 0; for (let i = 0; i < 64; i++) { s += B[i]; if (s < n * .04) lo = i / 64; if (s < n * .94) hi = i / 64; } if (lo > hi) lo = 0; }
  for (let p = 0; p < D.length; p += 4) {
    const n = r() - .5;
    if (how === 'negative') { for (let q = 0; q < 3; q++) D[p + q] = 255 - D[p + q] + n * 22; }
    else if (how === 'solar') { const l = lum(D, p), s = Math.abs(l * 2 - 1) ** .8, v = clamp(1 - s + n * .1); D[p] = 11 + v * 222; D[p + 1] = 11 + v * 218; D[p + 2] = 10 + v * 208; }
    else if (how === 'copy') { let v = clamp((lum(D, p) - lo) / Math.max(.1, hi - lo)); v = clamp((v - .46) * 2.6 + .5 + n * .55); D[p] = 11 + v * 222; D[p + 1] = 11 + v * 218; D[p + 2] = 10 + v * 208; }
    else for (let q = 0; q < 3; q++) D[p + q] += n * 13;
  }
  g.putImageData(im, 0, 0); return c;
}
// ---------- flowers: six heads photographed once from the garden, so a widget never needs the graphics card for one
export const FLOWERS = ['gulab', 'genda', 'nargis', 'surajmukhi', 'lala', 'kanwal'];
const vase = new Map();
export function flower(name) { if (!vase.has(name)) vase.set(name, new Promise((go, no) => { const i = new Image(); i.onload = () => go(i); i.onerror = no; i.src = `img/${name}.webp`; })); return vase.get(name); }
/** a flower as one ink. `glow` prints the light parts (for black paper), otherwise the dark parts. */
export async function flowerPrint(name, px, { ink = BLACK, cell = 4, glow = false, angle = .72 } = {}) {
  return halftone(await flower(name), px, px, { ink, cell, angle, levels: true, invert: glow, line: glow ? 5 : 6, fit: 'contain', tone: glow ? l => clamp(1 - (1 - l) ** 1.25 * 1.12) : l => clamp(l * 1.12 + .02) });
}

// ---------- letters
/** text round a circle, each letter given its own width. Returns the angle it ended at. */
export function arc(g, text, cx, cy, R, from, spread = 1) { let a = from; for (const ch of text) { const k = g.measureText(ch).width * spread / R; g.save(); g.translate(cx, cy); g.rotate(a + k / 2 + Math.PI / 2); g.textAlign = 'center'; g.fillText(ch, 0, -R); g.restore(); a += k; } return a; }
export const SANS = '"Archivo", "Noto Nastaliq Urdu", "Arial Black", sans-serif', URDU = '"Noto Nastaliq Urdu", serif', MONO = '"Martian Mono", monospace';
export const joined = s => /[\u0590-\u08FF\uFB1D-\uFEFC\u0900-\u0DFF]/.test(s);   // scripts whose letters must not be pulled apart
/** a tile of worn ink for text on the page: use it as a mask */
export function wearTile(seed = 4, amount = .55) { const [c, g] = sheet(1024, 1024); g.scale(2, 2); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); wear(g, 512, 512, seed, amount); return new Promise(go => c.toBlob(b => go(URL.createObjectURL(b)))); }
/** largest font size, in whole pixels, at which this element's text fits its box */
export function fit(el, max, min = 9) { let a = min, b = max; const over = () => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1; while (a < b) { const m = Math.ceil((a + b) / 2); el.style.fontSize = m + 'px'; if (over()) b = m - 1; else a = m; } el.style.fontSize = a + 'px'; return !over(); }
