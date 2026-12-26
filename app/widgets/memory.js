// memory.js: one thing it knows about her, winding in along a spiral to a flower. Click to turn it over and read it straight.
import { start, box, w, $, hash, turn, kind, ago, extras, openApp } from './lib/yaad.js';
import { BLACK, BONE, FLOWERS, INKS, SANS, TAU, fit, flowerPrint, joined, relief, rng, scratches, stage, wear } from './lib/print.js';

const FLOWER = { like: 'gulab', idea: 'surajmukhi', dislike: 'lala', person: 'genda', lesson: 'nargis', decision: 'kanwal' };
let extra = 0, read = false, now = null;
const EMPTY = { id: 'none', type: 'like', title: '', text: 'I know nothing about you yet. Not even your least favourite font. Teach me one thing and I will never shut up about it.', empty: true };
const pool = () => { const t = w.settings.type, own = w.data.memories.filter(m => m.by !== 'husband'), all = own.length ? own : w.data.memories; return (t ? all.filter(m => m.type === t) : all).slice().sort((a, b) => String(a.id).localeCompare(String(b.id))); };

/** the text along an Archimedean spiral, from the rim inwards. Without a colour it only answers whether it fits.
 *  Joined scripts go round the other way, a whole word at a time, so no letter is cut from its neighbour. */
function wind(g, text, C, R0, R1, size, colour, urdu) {
  const pitch = size * (urdu ? 1.9 : 1.17), dir = urdu ? -1 : 1; g.font = `${urdu ? 700 : 800} ${size}px ${SANS}`; g.direction = urdu ? 'rtl' : 'ltr';
  const gap = urdu ? size * .3 : 0, glyphs = (urdu ? text.split(' ') : [...text]).map(ch => [ch, g.measureText(ch).width * (urdu ? 1 : .985) + gap]); let need = 0; for (const x of glyphs) need += x[1];
  if (!colour) return need <= Math.PI * (R0 * R0 - R1 * R1) / pitch;
  g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let a = urdu ? -Math.PI * .28 : -Math.PI * .72, R = R0;
  for (const [ch, wd] of glyphs) { const s = wd / R / 2; a += s * dir; R -= pitch * s / TAU; g.save(); g.translate(C, C); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, -R); g.restore(); a += s * dir; R -= pitch * s / TAU; }
  return [a, R, pitch, dir];
}
async function draw(why) {
  if (why === 'settings' || why === 'data') extra = why === 'data' ? extra : 0;
  const S = box().w, C = S / 2, d = Math.max(1, Math.min(2, devicePixelRatio || 1)), all = pool(), m = now = all[turn(all.length, extra)] || (w.settings.type && w.data.memories.length ? { ...EMPTY, text: 'Nothing of that kind yet. Pick another kind, or go and have an opinion.' } : EMPTY);
  const ink = INKS[w.settings.ink] || INKS.acid, seed = hash(m.id), r = rng(seed), text = String(m.text || m.title || '').replace(/\s+/g, ' ').trim(), urdu = joined(text);
  // the disc: black stock, a thin bone border, a scuff or two
  let g = stage($('.paper'), S, S); g.beginPath(); g.arc(C, C, C - 1, 0, TAU); g.fillStyle = read ? BONE : BLACK; g.fill(); g.globalCompositeOperation = 'source-atop';
  if (!read) scratches(g, S, S, seed, 9, 'rgba(233,229,218,.3)'); g.drawImage(relief(S, S, seed, { folds: 3, amp: read ? .2 : .1, tooth: read ? .12 : .09 }), 0, 0, S, S);
  g.strokeStyle = read ? BLACK : BONE; g.lineWidth = Math.max(1, S / 260); g.beginPath(); g.arc(C, C, C - S * .022, 0, TAU); g.stroke();
  // the winding text
  const R1 = S * .275, R0 = C - S * .083; g = stage($('#disc'), S, S);
  let size = S * (urdu ? .07 : .078), line = text; const min = Math.max(urdu ? 10 : 7.5, S * .032);
  while (size > min && !wind(g, line, C, R0, R1, size, null, urdu)) size -= .25;
  if (!wind(g, line, C, R0, R1, size, null, urdu)) { const words = line.split(' '); while (words.length > 1 && !wind(g, words.join(' ') + ' ...', C, R0, R1, size, null, urdu)) words.pop(); line = words.join(' ') + ' ...'; }
  const [a, R, pitch, dir] = wind(g, line, C, R0 - size * .62 + S * .03, R1, size, BONE, urdu), f = Math.min(S * .68, Math.max(S * .5, 2 * (R - size * .3)));
  // whatever is left of the spiral carries on as a thin line up to the flower
  g.strokeStyle = ink; g.lineWidth = Math.max(1, size * .11); g.beginPath(); for (let A = a + dir * size * .6 / R, Q = R + size * .32, n = 0; Q > f * .49 && n < TAU * 1.5; A += .05 * dir, n += .05) { Q -= pitch * .05 / TAU; g.lineTo(C + Math.cos(A) * Q, C + Math.sin(A) * Q); } g.stroke();
  wear(g, S, S, seed ^ 5, .45); g = stage($('#flower'), S, S);
  await flowerPrint(FLOWER[m.type] || FLOWERS[seed % FLOWERS.length], Math.round(f * d), { ink, cell: Math.max(1.9, S / 150) * d, glow: true }).then(p => { g.save(); g.translate(C, C); g.rotate(r.n() * .3); g.drawImage(p, -f / 2, -f / 2, f, f); g.restore(); }).catch(() => { });
  // the back
  const T = $('#text'), b = $('#turn'); T.dir = 'auto'; T.style.lineHeight = urdu ? 1.75 : ''; T.firstElementChild.style.paddingTop = urdu ? '.4em' : ''; T.firstElementChild.textContent = text; $('#meta').textContent = m.empty ? '' : `${kind(m.type)}${ago(m) ? ', ' + ago(m) : ''}`;
  if (!fit(T, S * .082 | 0, 9)) { const words = text.split(' '); while (words.length > 4 && !fit(T, 9, 9)) { words.length = Math.floor(words.length * .9); T.firstElementChild.textContent = words.join(' ') + ' ...'; } }
  b.classList.toggle('read', read); b.setAttribute('aria-expanded', read); b.setAttribute('aria-label', `${m.empty ? '' : kind(m.type) + ': '}${text}`);
}
const flip = to => { read = to ?? !read; return draw(); };
$('#turn').addEventListener('click', () => flip());
const next = by => { extra += by; draw(); };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.target.closest?.('.tab')) return; if (e.key === 'ArrowRight') next(1); if (e.key === 'ArrowLeft') next(-1); if (e.key === 'Escape' && read) flip(false); });
extras.push({ id: 'next', label: 'Another one', when: () => pool().length > 1, run: () => next(1) }, { id: 'read', label: 'Turn it over', run: () => flip() }, { id: 'home', label: 'Open Yaad', run: openApp });
start(draw);
