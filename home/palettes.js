// palettes.js: the curated colours, the colour maths, and pulling a palette out of pictures.
export const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];
export const TYPE_NAME = { 'how-i-work': 'How I work', like: 'Like', dislike: 'Dislike', idea: 'Idea', history: 'History', decision: 'Decision', lesson: 'Lesson', person: 'Person', fact: 'Fact', reference: 'Reference' };
export const TYPE_PLURAL = { ...TYPE_NAME, like: 'Likes', dislike: 'Dislikes', idea: 'Ideas', decision: 'Decisions', lesson: 'Lessons', person: 'People', fact: 'Facts', reference: 'References' };
const T = list => Object.fromEntries(TYPES.map((t, i) => [t, list[i]]));

// ground, ink, one loud ink, and a colour for each kind of memory
//                                                      work       like       dislike    idea       history    decision   lesson     person     fact       reference
export const PALETTES = [
  { id: 'acid', name: 'Acid', ground: '#0B0B0A', ink: '#E9E5DA', loud: '#DFFF1B', types: T(['#DFFF1B', '#F0567F', '#E3211C', '#F4F1E6', '#8E9BC9', '#4A4DF2', '#6F8F3A', '#F29A2E', '#9FB3AE', '#B79AD6']) },
  { id: 'ultra', name: 'Ultramarine', ground: '#07081A', ink: '#E9E5DA', loud: '#2B2BE8', types: T(['#5D63FF', '#E9E5DA', '#E3211C', '#A9B4FF', '#77809F', '#3E43F5', '#8FB7E8', '#C7B4E8', '#9AA3B8', '#6C7BD9']) },
  { id: 'blood', name: 'Blood', ground: '#100605', ink: '#EFE3D6', loud: '#E3211C', types: T(['#E9E5DA', '#F0567F', '#E3211C', '#FFB49E', '#9C7A6C', '#C9B3D9', '#D9622B', '#F2836B', '#B9ADA3', '#A83A4E']) },
  { id: 'bottle', name: 'Bottle', ground: '#081611', ink: '#E4E9DC', loud: '#C9B3E6', types: T(['#7FCF9B', '#F0A0B9', '#D9544A', '#E9F0B8', '#8C9C7A', '#7FB6C9', '#A8C255', '#E8B27C', '#B5C4BA', '#C9B3E6']) },
  { id: 'xerox', name: 'Photocopier', ground: '#121211', ink: '#EDEAE2', loud: '#EDEAE2', types: T(['#FFFFFF', '#D9D6CE', '#6E6C67', '#F4F1E6', '#8B8983', '#C4C1B9', '#A5A29B', '#E2DFD7', '#97948D', '#B8B5AD']) },
  { id: 'bone', name: 'Bone', ground: '#E9E5DA', ink: '#0B0B0A', loud: '#E3211C', types: T(['#5C6E14', '#C7305B', '#B5140F', '#B77A12', '#56608C', '#2B2BE8', '#4C6A23', '#BF5E12', '#4F6660', '#76559B']) },
];

/** settings -> {id, ground, ink, loud, types}. Shared by the app, the worlds and the widgets. */
export function resolvePalette(s = {}) {
  if (s.palette === 'custom' && isHex(s.custom?.ground) && isHex(s.custom?.ink)) { const types = { ...PALETTES[0].types, ...s.custom.types }; return { id: 'custom', ground: s.custom.ground, ink: s.custom.ink, loud: isHex(s.custom.loud) ? s.custom.loud : Object.values(types).sort((a, b) => hexLch(b)[1] - hexLch(a)[1])[0], types }; }
  const p = PALETTES.find(x => x.id === s.palette) || PALETTES[0];
  return { id: p.id, ground: p.ground, ink: p.ink, loud: p.loud, types: { ...p.types } };
}

// ---------- colour maths, OKLab
const toLin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, toGam = c => c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055;
export const isHex = h => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h || '');
export function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
export const rgbHex = c => '#' + c.map(x => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
export function rgbLab([R, G, B]) {
  const r = toLin(R), g = toLin(G), b = toLin(B), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
export function labRgb([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(x => x <= 0 ? x : toGam(x));
}
export const labLch = ([L, a, b]) => [L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360];
export const lchLab = ([L, C, h]) => [L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
export const hexLch = h => labLch(rgbLab(hexRgb(h)));
export const inGamut = c => c.every(x => x >= -.002 && x <= 1.002);
export function lchHex([L, C, h]) { let c = labRgb(lchLab([L, C, h])); for (let i = 0; i < 24 && !inGamut(c); i++) { C *= .93; c = labRgb(lchLab([L, C, h])); } return rgbHex(c); }
export function mix(a, b, t) { const A = rgbLab(hexRgb(a)), B = rgbLab(hexRgb(b)); return rgbHex(labRgb(A.map((x, i) => x + (B[i] - x) * t))); }
const lum = h => { const [r, g, b] = hexRgb(h).map(toLin); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const isDark = h => rgbLab(hexRgb(h))[0] < .58;
/** the same colour, moved lighter or darker until it can be read on this ground */
export function readable(c, ground, want = 4.5) { let [L, C, h] = hexLch(c); const dir = isDark(ground) ? 1 : -1; let out = c; for (let i = 0; i < 40 && contrast(out, ground) < want; i++) { L += dir * .02; if (L > .99 || L < .04) break; out = lchHex([L, C, h]); } return out; }

// ---------- colours out of pictures
const cache = new Map();
function loadPixels(src, n = 34) {
  if (cache.has(src)) return cache.get(src);
  const p = new Promise(done => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, out = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) out.push(rgbLab([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255])); done(out); } catch { done([]); } };
    im.onerror = () => done([]); im.src = src;
  });
  cache.set(src, p); return p;
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + 1.8 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** clusters of colour, biggest first: [{lab, w}] */
export function cluster(px, k = 14) {
  if (!px.length) return [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, C = [px[Math.floor(px.length / 2)].slice()], near = px.map(p => d2(p, C[0]));
  while (C.length < Math.min(k, px.length)) { let sum = 0; for (const n of near) sum += n; if (sum < 1e-6) break; let r = rnd() * sum, i = 0; while (i < px.length - 1 && (r -= near[i]) > 0) i++; C.push(px[i].slice()); for (let j = 0; j < px.length; j++) near[j] = Math.min(near[j], d2(px[j], C[C.length - 1])); }
  let W = [];
  for (let it = 0; it < 9; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (const p of px) { let b = 0, bd = 1e9; for (let i = 0; i < C.length; i++) { const d = d2(p, C[i]); if (d < bd) { bd = d; b = i; } } const s = S[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    S.forEach((s, i) => { if (s[3]) C[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); W = S.map(s => s[3] / px.length);
  }
  return C.map((lab, i) => ({ lab, w: W[i] })).filter(c => c.w > .002).sort((a, b) => b.w - a.w);
}

/** a few colours worth copying from one picture */
export async function swatches(src, n = 5) {
  const cs = cluster(await loadPixels(src), 10), out = [];
  const score = c => Math.sqrt(c.w) * (.35 + Math.min(.25, Math.hypot(c.lab[1], c.lab[2])) * 5);
  const pool = [...cs];
  while (out.length < n && pool.length) { let best = 0, bs = -1; pool.forEach((c, i) => { const far = out.length ? Math.min(...out.map(o => Math.sqrt(d2(o.lab, c.lab)))) : .3, s = score(c) * Math.min(1, far / .16); if (s > bs) { bs = s; best = i; } }); out.push(pool.splice(best, 1)[0]); }
  return out.sort((a, b) => b.lab[0] - a.lab[0]).map(c => rgbHex(labRgb(c.lab)));
}

/** ground, ink and ten colours from a whole board */
export async function paletteFrom(srcs, dark = false) {
  const all = (await Promise.all(srcs.slice(0, 40).map(s => loadPixels(s)))).flat();
  if (all.length < 50) return null;
  const px = all.length > 24000 ? all.filter((_, i) => i % Math.ceil(all.length / 24000) === 0) : all, cs = cluster(px, 22), lch = cs.map(c => ({ ...c, lch: labLch(c.lab) }));
  const quiet = lch.filter(c => dark ? c.lch[0] < .45 : c.lch[0] > .78).sort((a, b) => b.w - a.w)[0] || lch[0];
  const ground = dark ? [Math.min(.26, Math.max(.17, quiet.lch[0])), Math.min(.055, quiet.lch[1]), quiet.lch[2]] : [Math.max(.915, Math.min(.965, quiet.lch[0])), Math.min(.045, quiet.lch[1]), quiet.lch[2]];
  const opp = lch.filter(c => dark ? c.lch[0] > .8 : c.lch[0] < .4).sort((a, b) => b.w - a.w)[0];
  const ink = dark ? [.94, Math.min(.03, opp?.lch[1] ?? .015), opp?.lch[2] ?? ground[2]] : [.24, Math.min(.06, opp?.lch[1] ?? .03), opp?.lch[2] ?? ground[2]];
  const G = lchHex(ground), pool = lch.filter(c => c.lch[1] > .03).map(c => ({ ...c, s: Math.sqrt(c.w) * (.2 + c.lch[1] * 6) })), picked = [];
  while (picked.length < 10 && pool.length) { let bi = 0, bs = -1; pool.forEach((c, i) => { const far = picked.length ? Math.min(...picked.map(p => Math.sqrt(d2(p.lab, c.lab)))) : .3; const s = c.s * Math.min(1, far / .12) ** 2; if (s > bs) { bs = s; bi = i; } }); picked.push(pool.splice(bi, 1)[0]); }
  let cols = picked.map(c => { let [L, C, h] = c.lch; C = Math.min(.21, C * 1.12); L = dark ? Math.min(.86, Math.max(.62, L)) : Math.max(.36, Math.min(.72, L)); return [L, C, h]; });
  for (let i = 0; cols.length && cols.length < 10; i++) { const [L, C, h] = cols[i % picked.length]; cols.push([dark ? Math.min(.9, L + .12) : Math.max(.3, L - .13), C * .8, h + 14]); }
  if (!cols.length) cols = TYPES.map((_, i) => [dark ? .55 + i * .035 : .7 - i * .04, .01, ground[2]]);
  // hand them out so a like still looks like a like: nearest hue first
  const types = {}, left = [...TYPES], want = PALETTES[dark ? 0 : PALETTES.length - 1].types;
  while (left.length) { let b = [0, 0, 1e9]; left.forEach((t, i) => { const w = hexLch(want[t]); cols.forEach((c, j) => { const dh = Math.abs(((c[2] - w[2] + 540) % 360) - 180); const d = dh / 180 + Math.abs(c[0] - w[0]) * .6 + Math.abs(c[1] - w[1]); if (d < b[2]) b = [i, j, d]; }); }); const [t] = left.splice(b[0], 1), [c] = cols.splice(b[1], 1); types[t] = readable(lchHex(c), G, 2.2); }
  const loud = Object.values(types).sort((a, b) => hexLch(b)[1] - hexLch(a)[1])[0];
  return { ground: G, ink: lchHex(ink), loud, types };
}
