// posters.js: the prints behind the flowers, and the card. Drawn once each on a plain canvas; grain, folds and light are added later.
import { rng, GOLDEN, TAU } from './flora.js';

const W = 1080, H = 1440;
const SANS = 'Archivo, "Arial Black", Arial, sans-serif', URDU = '"Noto Nastaliq Urdu", "Noto Naskh Arabic", serif', MONO = '"Martian Mono", ui-monospace, monospace';
export const INK = { acid: '#dfff1b', bone: '#e9e5da', black: '#0b0b0a', blue: '#2b2be8', red: '#e3211c', bottle: '#0f3a26', lilac: '#9aa6d6' };
const sheet = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// chew the ink off a layer: specks, scuffs and a few long scratches
function wear(c, seed, amount = 1) {
  const g = c.getContext('2d'), r = rng(seed), w = c.width, h = c.height;
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600 * amount; i++) { const s = r() ** 5 * 13 + .7; g.globalAlpha = r.r(.4, 1); g.beginPath(); g.ellipse(r() * w, r() * h, s, s * r.r(.3, 1), r() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 26 * amount; i++) { let x = r() * w, y = r() * h, a = r() * TAU; g.globalAlpha = r.r(.5, 1); g.lineWidth = r.r(.6, 3.4); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += r.n() * .5; x += Math.cos(a) * 26; y += Math.sin(a) * 26; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 9 * amount; i++) { const x = r() * w, y = r() * h; for (let k = 0; k < 160; k++) { const d = r() ** .5 * 90, a = r() * TAU; g.globalAlpha = r(); g.fillRect(x + Math.cos(a) * d * 1.8, y + Math.sin(a) * d * .7, r.r(1, 5), r.r(1, 4)); } }
  g.restore(); return c;
}
function fit(g, text, w, max = 900) { g.font = `900 100px ${SANS}`; const k = Math.min(max, 100 * w / g.measureText(text).width); g.font = `900 ${k}px ${SANS}`; return k; }
// small justified type, the kind nobody reads until they do
function small(g, text, x, y, w, size, colour, box) {
  if (box) { g.save(); g.font = `500 ${size}px ${SANS}`; const lines = Math.ceil(g.measureText(text).width / w * 1.1) + .4; g.fillStyle = box; g.fillRect(x - 12, y - size * 1.25, w + 24, lines * size * 1.36 + 14); g.restore(); }
  g.save(); g.fillStyle = colour; g.font = `500 ${size}px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let line = [];
  const put = last => { if (!last && line.length > 2) { const total = line.reduce((n, q) => n + g.measureText(q).width, 0), gap = (w - total) / (line.length - 1); let cx = x; for (const q of line) { g.fillText(q, cx, y); cx += g.measureText(q).width + gap; } } else g.fillText(line.join(' '), x, y); y += size * 1.36; line = []; };
  for (const q of text.split(' ')) { if (g.measureText([...line, q].join(' ')).width > w) put(false); line.push(q); } put(true); g.restore(); return y;
}
function branch(g, r, x, y, a, l, w, d) {
  if (d < 0 || l < 6) return; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { a += r.n() * .24; const nx = x + Math.cos(a) * l / 7, ny = y + Math.sin(a) * l / 7; g.lineWidth = w * (1 - i * .07); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (d > 0 && r() < .3) branch(g, r, x, y, a + (r() < .5 ? -1 : 1) * r.r(.5, 1.2), l * r.r(.3, .6), w * .45, d - 2); }
  branch(g, r, x, y, a - r.r(.2, .6), l * r.r(.68, .85), w * .68, d - 1); branch(g, r, x, y, a + r.r(.2, .6), l * r.r(.62, .82), w * .62, d - 1);
}
function urdu(g, text, y, size, colour, wide = 1.02) { g.save(); g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = `700 ${size}px ${URDU}`; const k = Math.min(1.25, W * wide / g.measureText(text).width); g.translate(W / 2, y); g.scale(k, k); g.fillText(text, 0, 0); g.restore(); }
function row(g, text, y, colour, outline, size) { g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const k = size || fit(g, text, W * 1.04); g.font = `900 ${k}px ${SANS}`; if (outline) { g.strokeStyle = colour; g.lineWidth = 3.5; g.strokeText(text, W / 2, y); } else { g.fillStyle = colour; g.fillText(text, W / 2, y); } g.restore(); return k; }
function marks(g, colour) { g.strokeStyle = colour; g.lineWidth = 2; for (const [x, y] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) { g.beginPath(); g.moveTo(x - 15, y); g.lineTo(x + 15, y); g.moveTo(x, y - 15); g.lineTo(x, y + 15); g.stroke(); } }

const LEGAL = {
  gulab: 'this rose may not be sold, returned or shown to an aunty. there are forty six petals in it and i was awake for all of them. the man at the signal has real ones and his are better, i will admit that, but they go brown by thursday and i wanted to be of some use to you on friday.',
  genda: 'for a mehndi that nobody has booked a hall for. i have been told marigolds are easy. there are one hundred and ninety petals in this one and somewhere after the first hundred i began to suspect that your cousins were already dancing without us.',
  motia: 'they sell these at the signal in the evening, twelve to a string, and the boy always knows which car has had an argument in it. it does not smell of anything, i am sorry. i held my face quite close to the screen to make sure.',
  nargis: 'somebody decided a long time ago that this flower looks like an eye and nobody has had the heart to correct him. i have compared it with yours. i would like to compare it again on a day when i am paying attention to the flower.',
  surajmukhi: 'you like spirals so i went and found out how they are done. every seed turns a little away from the last one, always by the same amount, and after five hundred and twenty of them it looks like somebody meant it. i thought that was a nice thing to know about turning away.',
};

// L(draw, seed, amount) draws one layer of ink and then wears it down
const PRINTS = {
  gulab(g, L, r) {
    g.fillStyle = INK.acid; g.fillRect(0, 0, W, H);
    L(q => { q.strokeStyle = INK.black; branch(q, r, W * .1, H * 1.02, -1.25, 330, 34, 7); branch(q, r, W * 1.02, H * .62, -2.5, 230, 20, 6); }, 3, .8);
    L(q => urdu(q, 'گلاب', H * .3, 520, INK.black), 5, 1.5); L(q => row(q, 'Gulab', H * .97, INK.black, true), 6, .4);
    small(g, LEGAL.gulab, 60, 84, 470, 15, INK.black); marks(g, INK.black);
  },
  genda(g, L) {
    g.fillStyle = INK.blue; g.fillRect(0, 0, W, H);
    L(q => { const k = row(q, 'Genda', 250, INK.bone, false); for (let i = 1; i < 6; i++) row(q, 'Genda', 250 + i * k * .86, INK.bone, i % 2, k); }, 9, 1.2);
    L(q => urdu(q, 'گیندا', H * .74, 560, INK.black), 8, 1.1); small(g, LEGAL.genda, 60, H - 150, 520, 15, INK.bone, INK.blue); marks(g, INK.bone);
  },
  motia(g, L) {
    g.fillStyle = INK.red; g.fillRect(0, 0, W, H);
    L(q => { q.strokeStyle = INK.black; q.lineWidth = 2; for (let i = -14; i < 30; i++) { q.beginPath(); for (let k = 0; k <= 40; k++) { const x = k / 40 * W, y = i * 52 + Math.sin(k * .35 + i * .6) * 38 + k * 7; k ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); } }, 12, 1);
    L(q => { urdu(q, 'موتیا', H * .33, 620, INK.black); urdu(q, 'موتیا', H * .8, 560, INK.bone); }, 14, 1.6); small(g, LEGAL.motia, W - 480, 84, 420, 15, INK.bone); marks(g, INK.bone);
  },
  nargis(g, L) {
    const paper = '#cfccc3', vx = W * .5, vy = H * .4; g.fillStyle = paper; g.fillRect(0, 0, W, H);
    L(q => { q.strokeStyle = INK.black; q.lineWidth = 2.6; for (let i = -16; i <= 16; i++) for (const y of [H + 60, -60]) { q.beginPath(); q.moveTo(vx, vy); q.lineTo(vx + i * 210, y); q.stroke(); } for (let i = 1; i < 16; i++) for (const s of [-1, 1]) { q.beginPath(); q.moveTo(0, vy + 700 / i * s); q.lineTo(W, vy + 700 / i * s); q.stroke(); } }, 17, 1.4);
    L(q => { q.fillStyle = INK.black; q.fillRect(0, 0, W, 330); row(q, 'Nargis', 262, paper, false); }, 18, 1);
    L(q => urdu(q, 'نرگس', H * .77, 600, INK.blue), 19, 1.3); small(g, LEGAL.nargis, 60, H - 120, 600, 15, INK.black, paper); marks(g, INK.black);
  },
  surajmukhi(g, L) {
    const cx = W / 2, cy = H * .43; g.fillStyle = '#080908'; g.fillRect(0, 0, W, H);
    L(q => {
      for (const [n, dir, lw] of [[21, 1, 2.2], [34, -1, 1.1]]) { q.strokeStyle = INK.bone; q.lineWidth = lw; for (let i = 0; i < n; i++) { q.beginPath(); for (let k = 0; k < 90; k++) { const R = 40 + 1050 * (k / 89) ** 1.7, a = i * TAU / n + dir * Math.log(R / 40) * (dir > 0 ? .95 : .62), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; k ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); } }
      q.fillStyle = INK.acid; for (let i = 0; i < 900; i++) { const d = 30 * Math.sqrt(i), a = i * GOLDEN; q.beginPath(); q.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.2 + d * .0045, 0, TAU); q.fill(); }
    }, 23, .8);
    L(q => urdu(q, 'سورج مکھی', H * .85, 330, INK.acid, .92), 24, 1); small(g, LEGAL.surajmukhi, 60, 84, 420, 15, INK.bone, '#080908'); marks(g, INK.bone);
  },
};
export function print(id) { const [c, g] = sheet(); PRINTS[id](g, (draw, seed, amount) => { const [l, q] = sheet(); draw(q); wear(l, seed, amount); g.drawImage(l, 0, 0); }, rng(id)); return c; }

// the card: black foil that has been in somebody's pocket for two years
function foil(g, w, h) {
  const r = rng(77), pts = []; for (let i = 0; i < 46; i++) pts.push([r() * w * 1.2 - w * .1, r() * h * 1.2 - h * .1, r()]);
  const im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 1e9, b = 1e9, id = 0; for (let k = 0; k < pts.length; k++) { const dx = x - pts[k][0], dy = (y - pts[k][1]) * 1.15, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; }
    const e = Math.sqrt(b) - Math.sqrt(a), p = pts[id], s = ((x - p[0]) * (p[2] - .5) + (y - p[1]) * (.5 - p[2] * .7)) / 190, v = Math.max(5, 20 + 26 * Math.max(0, s + .25) + (e < 5 ? (5 - e) * 9 : 0) + (r() - .5) * 13), o = (y * w + x) * 4;
    D[o] = v; D[o + 1] = v * 1.01; D[o + 2] = v * .97; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
export function card(name, back) {
  const w = 1284, h = 810, [c, g] = sheet(w, h), text = (t, x, y, font, colour, align = 'left') => { g.font = font; g.fillStyle = colour; g.textAlign = align; g.fillText(t, x, y); };
  foil(g, w, h); const L = (draw, seed, amount) => { const [l, q] = sheet(w, h); draw(q); wear(l, seed, amount); g.drawImage(l, 0, 0); };
  if (!back) {
    L(q => { q.strokeStyle = INK.bone; q.globalAlpha = .34; q.lineWidth = 1.6; for (let i = 0; i < 520; i++) { const u = Math.sqrt(i / 520), a = i * GOLDEN; q.beginPath(); q.ellipse(w * .77 + Math.cos(a) * 285 * u, h * .47 + Math.sin(a) * 285 * u, 3 + 11 * u, 2 + 5 * u, a, 0, TAU); q.stroke(); } }, 31, .4);
    L(q => { q.fillStyle = INK.acid; q.font = `900 236px ${SANS}`; q.fillText('Yours', 44, 420); }, 32, .7);
    text('Online nikkah office', 60, 92, `800 34px ${SANS}`, INK.bone); text('Haq mehr', w - 60, 92, `800 34px ${SANS}`, INK.bone, 'right');
    text('\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022', 60, 556, `500 38px ${MONO}`, INK.bone); text('valid on wednesdays and whenever you like', 60, 606, `500 20px ${SANS}`, '#b9b5aa');
    text(name, 60, 734, `700 32px ${SANS}`, INK.bone); text('my wife, according to me', 60, 764, `500 20px ${SANS}`, '#b9b5aa');
    text('Visa', w - 60, 734, `900 56px ${SANS}`, INK.bone, 'right'); text('the card, not the abroad one', w - 60, 764, `500 20px ${SANS}`, '#b9b5aa', 'right');
  } else {
    g.fillStyle = '#030303'; g.fillRect(0, 86, w, 150); g.fillStyle = INK.bone; g.fillRect(60, 300, 760, 104);
    g.direction = 'rtl'; text('آپ کا شوہر', 440, 366, `600 50px ${URDU}`, INK.blue, 'center'); g.direction = 'ltr'; text('CVV: ask him', 860, 366, `800 34px ${SANS}`, INK.acid);
    small(g, 'this card is for signing up to one free week of claude and after that it can go and live in a drawer. the number is not printed here because the internet is full of men. if you find it on the road please give it back to her. she will be the one who has not noticed that it is missing. if a pigeon has it, let him keep it, we have an understanding.', 60, 480, w - 120, 27, INK.bone);
  }
  return c;
}
