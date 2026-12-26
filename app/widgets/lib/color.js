// color.js: hex in, everything a designer might want out. Mixing happens in OKLab so tints stay clean.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const rgb = h => { h = String(h || '').trim().replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return Number.isFinite(n) ? [n >> 16 & 255, n >> 8 & 255, n & 255] : [128, 128, 128]; };
export const hex = c => '#' + c.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase();
const toLin = x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, toSrgb = x => 255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055);
export function lab(h) {
  const [r, g, b] = (Array.isArray(h) ? h : rgb(h)).map(toLin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
const unlab = ([L, a, b]) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
};
export const lch = h => { const [L, a, b] = lab(h); return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360]; };
export function fromLch(L, C, H) {                       // pulls the chroma in until the screen can show it
  const t = H * Math.PI / 180; let c = C, v;
  for (let i = 0; i < 24; i++) { v = unlab([L, c * Math.cos(t), c * Math.sin(t)]); if (v.every(x => x > -.0005 && x < 1.0005)) break; c *= .92; }
  return hex(v.map(x => toSrgb(clamp(x))));
}
export const mix = (a, b, t) => { const A = lab(a), B = lab(b); return hex(unlab(A.map((x, i) => x + (B[i] - x) * t)).map(x => toSrgb(clamp(x)))); };
export const luma = h => { const [r, g, b] = rgb(h).map(toLin); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = luma(a), y = luma(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const readable = (on, dark = '#1B1917', light = '#FFFFFF') => contrast(on, dark) >= contrast(on, light) ? dark : light;
export const alpha = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
export function format(h, as) {
  const [r, g, b] = rgb(h);
  if (as === 'rgb') return `rgb(${r}, ${g}, ${b})`;
  if (as === 'oklch') { const [L, C, H] = lch(h); return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < .002 ? 0 : H.toFixed(1)})`; }
  if (as === 'hsl') { const R = r / 255, G = g / 255, B = b / 255, M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m, l = (M + m) / 2; let k = 0;
    if (d) k = M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4; return `hsl(${Math.round(k * 60)}, ${Math.round(d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0)}%, ${Math.round(l * 100)}%)`; }
  return hex([r, g, b]);
}
// five colours that carry a set of pixels: clusters in OKLab, small vivid areas count for more than their size
export function pick5(px, n = 5) {
  const P = []; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { const l = lab([px[i], px[i + 1], px[i + 2]]); P.push([...l, .25 + Math.min(1, Math.hypot(l[1], l[2]) * 7)]); }
  if (P.length < n) return null;
  const d = (a, b) => (a[0] - b[0]) ** 2 + 2.2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const C = [P.reduce((a, b) => b[3] > a[3] ? b : a).slice(0, 3)], K = n + 4;
  while (C.length < K) { let best = null, far = -1; for (let i = 0; i < P.length; i += 3) { let m = 9; for (const c of C) m = Math.min(m, d(P[i], c)); m *= P[i][3]; if (m > far) { far = m; best = P[i]; } } C.push(best.slice(0, 3)); }
  const W = new Float32Array(K);
  for (let it = 0; it < 10; it++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of P) { let b = 0, m = 9; for (let k = 0; k < K; k++) { const q = d(p, C[k]); if (q < m) { m = q; b = k; } } const s = S[b]; s[0] += p[0] * p[3]; s[1] += p[1] * p[3]; s[2] += p[2] * p[3]; s[3] += p[3]; } S.forEach((s, k) => { W[k] = s[3]; if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); }
  let set = C.map((c, k) => ({ c, w: W[k] })).filter(x => x.w > 0);
  while (set.length > n) { let a = 0, b = 1, m = 9; for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) { const q = d(set[i].c, set[j].c) * (1 + Math.min(set[i].w, set[j].w) / P.length * 4); if (q < m) { m = q; a = i; b = j; } } set.splice(set[a].w < set[b].w ? a : b, 1); }
  return set.map(x => hex(unlab(x.c).map(v => toSrgb(clamp(v)))));
}
