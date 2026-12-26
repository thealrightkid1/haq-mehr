// palette.js: five strips torn off a board and laid over each other. Click one and its colour is on the clipboard.
import { start, box, w, $, el, hash, extras, openApp } from './lib/yaad.js';
import { BLACK, BONE, outline, relief, rng, stage, torn, trace } from './lib/print.js';
import { contrast, format, lab, luma } from './lib/color.js';

let extra = 0;
const ok = h => /^#[0-9a-f]{6}$/i.test(h || '') && h.toLowerCase() !== '#8a8580';
const apart = (a, b) => { const A = lab(a), B = lab(b); return Math.hypot((A[0] - B[0]) * .9, (A[1] - B[1]) * 2, (A[2] - B[2]) * 2); };
function colours() {
  const own = w.settings.board, from = own ? w.data.boards.filter(b => b.board === own) : w.data.boards;
  if (!own && !extra && w.today.palette.length === 5) return w.today.palette;
  const sets = from.map(b => b.pins.flatMap(p => [...(p.palette || []), p.tone]).filter(ok)).filter(s => s.length), pick = own ? sets.flat() : sets[extra % (sets.length || 1)] || [];
  if (!pick.length) return w.today.palette;
  // start somewhere different each time, then keep taking whatever is furthest from what is already on the table
  const out = [pick[(hash(own) + extra * 7) % pick.length]]; while (out.length < 5) { let best = null, far = .035; for (const c of pick) { const d = Math.min(...out.map(o => apart(o, c))); if (d > far) { far = d; best = c; } } if (!best) break; out.push(best); }
  return out;
}
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = el('textarea'); t.value = text; document.body.append(t); t.select(); const done = document.execCommand('copy'); t.remove(); return done; } }

function draw(why) {
  if (why === 'settings') extra = 0;
  const { w: W, h: H } = box(), list = $('#strips'), upright = w.size === 'm', keep = document.activeElement?.closest?.('li')?.dataset.i, set = colours().slice().sort((a, b) => luma(b) - luma(a)), real = set.length > 0, all = real ? set : [BONE, '#cfcabd', '#aeaa9f', '#6f6c64', BLACK], n = all.length;
  list.replaceChildren(); list.hidden = false;
  const L = upright ? W : H, over = 12, each = (L - 4 + over * (n - 1)) / n;
  all.forEach((hex, i) => {
    const r = rng(hash(hex + i)), li = el('li'), c = el('canvas'), long = (upright ? H : W) - r.r(2, 16), slide = r.r(0, (upright ? H : W) - long), at = 2 + i * (each - over), cw = upright ? each : long, ch = upright ? long : each;
    li.dataset.i = i; Object.assign(li.style, { left: (upright ? at : slide) + 'px', top: (upright ? slide : at) + 'px', width: cw + 'px', height: ch + 'px', rotate: r.n() * (upright ? 1.1 : .7) + 'deg' }); li.style.setProperty('--lift', upright ? 'translateY(-5px)' : 'translateX(5px)');
    // torn paper: the colour stops a little short of the rip, so the white core shows
    const g = stage(c, cw, ch), side = depth => (a, b) => torn(a, b, r, depth), edge = outline(0, 0, cw, ch, [side(7), side(7), side(7), side(7)]); trace(g, edge); g.fillStyle = '#f4f1e9'; g.fill(); g.save(); g.clip();
    trace(g, outline(1.5, 1.5, cw - 3, ch - 3, [side(9), side(8), side(9), side(8)])); g.fillStyle = hex; g.fill(); g.drawImage(relief(cw, ch, hash(hex), { folds: 3, amp: .16, tooth: .1, reach: 40 }), 0, 0, cw, ch); g.restore(); li.append(c);
    if (real) {
      const b = el('button', 'worn'), t = el('span', '', format(hex, 'hex').slice(1)), v = contrast(hex, BLACK), z = contrast(hex, '#FFFFFF'), ink = v > z ? BLACK : BONE, text = format(hex, w.settings.format); b.type = 'button'; b.style.color = ink; b.setAttribute('aria-label', `Copy ${text}`); b.title = `Copy ${text}`; b.append(t);
      b.style.webkitMaskPosition = b.style.maskPosition = `${r() * 512 | 0}px ${r() * 512 | 0}px`;
      b.append(el('small', '', `${format(hex, 'rgb')}\n${v > z ? 'Black' : 'White'} type reads ${Math.max(v, z).toFixed(1)} to 1`));
      let back; b.addEventListener('click', async () => { const done = await copy(text); clearTimeout(back); t.textContent = done ? 'Copied' : 'No luck'; $('[role=status]').textContent = done ? `${text} copied` : 'It would not copy'; back = setTimeout(() => { t.textContent = format(hex, 'hex').slice(1); }, 1100); }); li.append(b);
    }
    list.append(li);
  });
  const p = $('#none'); p.hidden = real;
  if (!real) { p.style.maxHeight = p.style.height = ''; p.style.cssText = `background:${BONE};padding:10px 12px;border:1px solid ${BLACK};line-height:1.2`; p.textContent = w.data.pins.length ? 'These pins have no colours I can read. Very mysterious of you.' : 'No boards, so here is fifty shades of nothing. Pin some pictures and I will steal their colours.'; p.style.fontSize = w.size === 's' ? '12px' : w.size === 'm' ? '15px' : '24px'; }
  if (keep != null) list.querySelector(`[data-i="${keep}"] button`)?.focus();
}
extras.push({ id: 'more', label: 'Tear off another five', when: () => w.data.pins.length > 0, run: () => { extra++; draw(); } }, { id: 'all', label: 'Copy all five', when: () => colours().length > 0, run: () => copy(colours().map(c => format(c, w.settings.format)).join('\n')) }, { id: 'home', label: 'Open Yaad', run: openApp });
start(draw);
