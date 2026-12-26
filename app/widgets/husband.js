// husband.js: a postage stamp worth nothing, with something to say. A new flower and a new line every day.
import { start, box, w, $, hash } from './lib/yaad.js';
import { BLACK, BONE, FLOWERS, INKS, SANS, TAU, arc, bites, fit, flowerPrint, joined, outline, relief, sheet, stage, trace, wear } from './lib/print.js';

start(async () => {
  const { w: W, h: H } = box(), now = new Date(), seed = hash(now.toDateString()), ink = INKS[w.settings.ink] || INKS.red, on = w.settings.ink === 'acid' ? BLACK : BONE;
  const k = W / 276, d = Math.max(1, Math.min(2, devicePixelRatio || 1)), pad = W * .062, iw = W - pad * 2, ih = H - pad * 2, fs = iw * 1.06;
  const dots = await flowerPrint(FLOWERS[seed % FLOWERS.length], Math.round(fs * d), { cell: Math.max(2.3, 2.9 * k) * d }).catch(() => null);
  const g = stage($('.paper'), W, H), side = (a, b) => bites(a, b, 10.5 * Math.max(.82, k ** .5), 3.1 * Math.max(.82, k ** .5));
  trace(g, outline(1, 1, W - 2, H - 2, [side, side, side, side])); g.fillStyle = BONE; g.fill(); g.globalCompositeOperation = 'source-atop';
  // the ink plate, a hair off register
  const [p, q] = sheet(iw * d, ih * d); q.scale(d, d); q.fillStyle = ink; q.fillRect(0, 0, iw, ih);
  if (dots) q.drawImage(dots, iw * .33 - fs / 2, ih * .36 - fs / 2, fs, fs);
  wear(q, iw, ih, seed ^ 9, .5); g.drawImage(p, pad + 1.5, pad + .5, iw, ih);
  // cancelled
  const [m, z] = sheet(W * 2, H * 2), cx = W * .79, cy = H * .19, R = W * .185; z.scale(2, 2); z.strokeStyle = z.fillStyle = BLACK; z.lineWidth = 1.1 * Math.max(1, k); z.textAlign = 'center'; z.textBaseline = 'middle';
  for (const a of [R, R * .64]) { z.beginPath(); z.arc(cx, cy, a, 0, TAU); z.stroke(); }
  const ring = 'Online nikkah office  Delivered by hand  '; z.font = `800 ${R * .25}px ${SANS}`; let wide = 0; for (const ch of ring) wide += z.measureText(ch).width; arc(z, ring, cx, cy, R * .81, -2.9, TAU * R * .81 / wide);
  z.save(); z.translate(cx, cy); z.rotate(-.22); z.textAlign = 'center'; z.font = `900 ${R * .5}px ${SANS}`; z.fillText(String(now.getDate()), 0, -R * .1); z.font = `800 ${R * .24}px ${SANS}`; z.fillText(now.toLocaleDateString('en', { month: 'short' }), 0, R * .3); z.restore();
  for (let i = 0; i < 5; i++) { z.beginPath(); for (let t = 0; t <= 40; t++) { const X = cx - R * 1.06 - t / 40 * W * .56, Y = cy - R * .55 + i * R * .28 + Math.sin(t * .42 + i * .1) * R * .09 + t * .12 * k; t ? z.lineTo(X, Y) : z.moveTo(X, Y); } z.stroke(); }
  wear(z, W, H, seed ^ 3, 1.5); g.globalAlpha = .9; g.drawImage(m, 0, 0, W, H); g.globalAlpha = 1;
  g.drawImage(relief(W, H, seed ^ 21, { folds: 4, amp: .2, tooth: .13, reach: 40 }), 0, 0, W, H);
  const line = $('#line'); line.firstElementChild.textContent = w.today.husband || 'Your husband has nothing today. Enjoy the silence.'; line.style.color = on; line.dir = 'auto'; line.style.lineHeight = joined(w.today.husband) ? 1.75 : ''; line.firstElementChild.style.paddingTop = joined(w.today.husband) ? '.4em' : '';
  line.style.textShadow = [2, 4, 6, 9].map(b => `0 0 ${b * k}px ${ink}`).join(); fit(line, W * .098 | 0, 9);
});
