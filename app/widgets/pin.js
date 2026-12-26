// pin.js: a picture from her boards, mounted on black card with a thin bone border. Click for the next one. Drop a picture on it to pin it.
import { start, box, w, $, on, hash, turn, picture, link, visit, upload, extras, openApp } from './lib/yaad.js';
import { BLACK, BONE, cross, develop, relief, scratches, stage } from './lib/print.js';

let extra = 0, now = null, seq = 0; const broken = new Set(), root = document.documentElement;
const pool = () => w.data.pins.filter(p => picture(p) && !broken.has(p.id) && (!w.settings.board || p.board === w.settings.board));
const load = src => new Promise((go, no) => { const i = new Image(); i.onload = () => go(i); i.onerror = no; i.src = src; });

async function draw(why) {
  const mine = ++seq; let all = pool(), img = null, pin = null, at = 0;
  if (why === 'settings') extra = 0;
  while (all.length) { at = turn(all.length, extra); pin = all[at]; try { img = await load(picture(pin)); break; } catch { broken.add(pin.id); pin = null; all = pool(); } }
  if (mine !== seq) return;
  const { w: W, h: H } = box(), pad = Math.round(W * .055) + 3, cap = W < 240 ? 24 : 36, dpr = Math.max(1, Math.min(3, devicePixelRatio || 1));
  let iw = W - pad * 2, ih = H - pad - cap; if (img) { const r = Math.max(.42, Math.min(2.4, img.naturalWidth / img.naturalHeight)); if (iw / ih > r) iw = ih * r; else ih = iw / r; }
  iw = Math.max(iw, Math.min(150, W - pad * 2)); const mw = Math.round(iw + pad * 2), mh = Math.round(ih + pad + cap), S = $('.object').style;
  for (const [k, v] of Object.entries({ x: (W - mw) / 2, y: (H - mh) / 2, mw, mh, p: pad, c: cap })) S.setProperty('--' + k, v + 'px');
  const seed = hash(pin?.id || 'empty'); let g = stage($('.paper'), mw, mh); g.fillStyle = BLACK; g.fillRect(0, 0, mw, mh); scratches(g, mw, mh, seed, 5, 'rgba(233,229,218,.22)');
  g.drawImage(relief(mw, mh, seed, { folds: 3, amp: .1, tooth: .1 }), 0, 0, mw, mh); g.strokeStyle = BONE; g.lineWidth = 1; g.strokeRect(pad - 4.5, pad - 4.5, iw + 9, ih + 9);
  g.globalAlpha = .75; g.lineWidth = .7; for (const [x, y] of [[pad * .4, pad * .4], [mw - pad * .4, pad * .4], [pad * .4, mh - pad * .4], [mw - pad * .4, mh - pad * .4]]) cross(g, x, y, 3); g.globalAlpha = 1;
  const shot = $('#shot'); g = stage(shot, mw, mh); $('#none').hidden = !!img; $('#cap').hidden = !img; now = pin;
  if (img) {
    g.drawImage(develop(img, Math.round(iw * dpr), Math.round(ih * dpr), w.settings.print, seed), pad, pad, iw, ih);
    if (iw > 170) { g.drawImage(relief(iw, ih, seed ^ 7, { folds: 2, amp: .13, tooth: .03, full: .2 }), pad, pad, iw, ih); }
    const c = $('#cap'), title = pin.title || pin.board || 'Untitled'; c.querySelector('b').textContent = title; c.querySelector('i').textContent = `${at + 1}/${all.length}`; $('#site').hidden = !link(pin) || mw < 230;
    $('#mount').setAttribute('aria-label', `${title}. ${all.length > 1 ? 'Show the next pin' : 'Your only pin'}`);
    if (why === 'next') { shot.classList.add('fresh'); shot.getBoundingClientRect(); requestAnimationFrame(() => shot.classList.remove('fresh')); }
  } else {
    g.strokeStyle = 'rgba(233,229,218,.28)'; g.lineWidth = .8; g.beginPath(); g.moveTo(pad, pad); g.lineTo(pad + iw, pad + ih); g.moveTo(pad + iw, pad); g.lineTo(pad, pad + ih); g.stroke();
    const b = $('#none'), t = b.querySelector('strong'), s = document.createElement('span'); t.textContent = 'Nothing'; s.textContent = 'pinned'; t.append(s);
    b.querySelector('p').textContent = w.settings.board && w.data.pins.length ? 'This board has no pictures in it. Pick another one in settings.' : 'Drop a picture on me. I am a wall with nothing on it and people can tell.';
    $('#mount').setAttribute('aria-label', 'Nothing pinned yet. Drop a picture here, or press to open Yaad.');
  }
}
const next = by => { if (pool().length < 2) return; extra += by; draw('next'); };
$('#mount').addEventListener('click', () => now ? next(1) : openApp());
$('#site').addEventListener('click', () => visit(now?.url));
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.target.closest?.('.tab')) return; if (e.key === 'ArrowRight') next(1); if (e.key === 'ArrowLeft') next(-1); });

const say = $('#say'); let hush; const tell = (t, ms) => { say.textContent = t; say.hidden = false; clearTimeout(hush); if (ms) hush = setTimeout(() => { say.hidden = true; }, ms); };
let depth = 0; addEventListener('dragenter', () => { depth++; root.classList.add('over'); }); addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; root.classList.remove('over'); } });
addEventListener('drop', async e => {
  depth = 0; root.classList.remove('over'); const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); if (!files.length) return tell('Pictures only', 1800);
  try { tell('Pinning'); for (const f of files) await upload(f, w.settings.board); tell(files.length > 1 ? `${files.length} pinned` : 'Pinned', 1600); } catch (err) { tell(err.message, 5000); }
});
extras.push({ id: 'next', label: 'Next pin', when: () => pool().length > 1, run: () => next(1) }, { id: 'site', label: 'Open where it came from', when: () => !!link(now), run: () => visit(now.url) }, { id: 'home', label: 'Open Yaad', run: openApp });
on('data', () => broken.clear());
start(draw);
