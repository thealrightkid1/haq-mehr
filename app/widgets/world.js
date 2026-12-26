// world.js: one frame of film with her memory living in it. It holds still unless she points at it, so it costs nothing the rest of the time.
import { WORLDS } from './catalog.js';
import { start, box, w, $, el, on, hash, reduced, kind, ago, extras, openApp } from './lib/yaad.js';
import { BLACK, BONE, INKS, MONO, SANS, TAU, relief, rng, scratches, sheet, stage, wear } from './lib/print.js';

const frame = $('#frame'), cap = $('#cap'), none = $('#none');
const YAAD = { ground: BLACK, ink: BONE, types: { 'how-i-work': '#DFFF1B', like: '#F0567F', dislike: '#E3211C', idea: '#F4F1E6', history: '#8E9BC9', decision: '#2B2BE8', lesson: '#6F8F3A', person: '#F29A2E', fact: '#9FB3AE', reference: '#5E6B4C' } };
let world = null, canvas = null, shown = '', items = [], size = { w: 1, h: 1 }, seq = 0, lost = 0;
const nameOf = id => WORLDS.find(x => x[0] === id)?.[1] || 'World';

function dataNow() {
  const now = Date.now(), made = w.data.memories.map(m => +new Date(m.created || m.updated) || now), span = Math.max(864e5 * 30, now - Math.min(now, ...made));
  return w.data.memories.slice(0, 2000).map((m, i) => ({ id: String(m.id), title: m.title || '', text: m.text || '', type: m.type, project: m.project || '', created: m.created, updated: m.updated, seed: hash(m.id), age: Math.min(1, Math.max(0, (now - made[i]) / span)) }));
}
// ------------------------------------------------------------------ the clock: runs only when there is a reason to
let raf = 0, clock = 20, last = 0, until = 0, over = false; const pointer = { x: -1e4, y: -1e4, down: false, inside: false };
const wants = t => world && w.awake && !document.hidden && (over || t < until || (w.settings.motion === 'always' && !w.battery && !reduced));
function tick(t) {
  raf = 0; if (!wants(t)) { last = 0; return; }
  const gap = Math.max(1000 / (over || t < until ? 30 : 15), cost > 25 ? cost * 4 : 0); if (!last || t - last >= gap - 3) { const dt = last ? Math.min(.08, (t - last) / 1000) : 1 / 30; last = t; clock += dt; paint(dt); }
  raf = requestAnimationFrame(tick);
}
let cost = 0;                                             // what a frame takes here; a slow machine gets fewer of them
function paint(dt) { const t = performance.now(); try { world.frame(clock, dt, pointer); cost += (performance.now() - t - cost) * .2; } catch (e) { console.warn('world', e.stack); fallback(); } }
const run = (ms = 0) => { until = Math.max(until, performance.now() + ms); if (!raf && wants(performance.now())) raf = requestAnimationFrame(tick); };
const settle = () => { if (!world) return; const t = performance.now(); for (let i = 45; i > 0 && world && performance.now() - t < 350; i--) { clock += 1 / 30; paint(1 / 30); } };

// ------------------------------------------------------------------ no graphics card, or a world that would not open: a spiral drawn by hand
function plain(c) {
  const g = c.getContext('2d'); let W = 1, H = 1, list = [], pal = YAAD;
  const spot = i => { const q = (i + 1) / (list.length + 1), a = q * TAU * 4.2, R = (.05 + .46 * q) * Math.min(W, H); return [W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, 1.6 + 2.6 * q]; };
  return { setData(x) { list = x.slice().sort((a, b) => b.age - a.age); }, setOptions() { }, setPalette(p) { pal = p; }, resize(a, b, d) { W = a; H = b; c.width = a * d; c.height = b * d; g.setTransform(d, 0, 0, d, 0, 0); },
    frame() { g.fillStyle = pal.ground; g.fillRect(0, 0, W, H); g.strokeStyle = pal.ink; g.globalAlpha = .5; g.lineWidth = .8; g.beginPath(); for (let k = 0; k <= 400; k++) { const q = k / 400, a = q * TAU * 4.2, R = (.05 + .46 * q) * Math.min(W, H); g.lineTo(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); } g.stroke(); g.globalAlpha = 1; list.forEach((m, i) => { const [x, y, r] = spot(i); g.fillStyle = pal.types[m.type] || pal.ink; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); },
    hit(x, y) { return list.find((m, i) => { const p = spot(i); return Math.hypot(p[0] - x, p[1] - y) < 8; }) || null; }, focus() { }, destroy() { } };
}
const fresh = () => { canvas?.remove(); canvas = el('canvas'); canvas.setAttribute('aria-hidden', 'true'); frame.prepend(canvas); return canvas; };
const dress = pal => { world.resize(size.w, size.h, Math.min(2, devicePixelRatio || 1)); world.setPalette(pal); };
function fallback() { try { world?.destroy(); } catch { /* it was broken anyway */ } world = plain(fresh()); dress(YAAD); world.setData(items); world.frame(clock, 0, pointer); shown = ''; }

async function colours() { try { const m = await import('/palettes.js'); const p = m.resolvePalette(w.data.settings); return p?.ground && p.types ? p : YAAD; } catch { return YAAD; } }
async function build(id) {
  const mine = ++seq, pal = await colours();
  for (const pick of [id, 'spiral', 'sky']) {
    let mod; try { mod = (await import(`/worlds/${pick}.js`)).default; } catch { continue; } if (mine !== seq) return;
    try {
      try { world?.destroy(); } catch { /* old one */ } world = null; cost = 0; const c = fresh(); world = mod.create(c, { palette: pal, reduced, name: w.data.name, small: true, boards: w.data.boards });
      const own = w.data.settings.worlds?.[pick] || w.data.settings.options?.[pick] || {}; dress(pal); world.setOptions({ ...Object.fromEntries((mod.options || []).map(o => [o.key, o.default])), ...own }); world.setBoards?.(w.data.boards); world.setData(items);
      c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (canvas !== c) return; if (lost++ < 3) setTimeout(() => { if (canvas === c) build(id).then(settle); }, 800); else fallback(); });
      shown = id; return settle();
    } catch (e) { console.warn('world', pick, e.stack); world = null; }
  }
  if (mine === seq) fallback();
}

// ------------------------------------------------------------------ the film
function film(name) {
  const { w: W, h: H } = box(), flat = W > H, g = stage($('.paper'), W, H), ink = INKS[w.settings.ink] || INKS.acid, r = rng(8), side = w.size === 's' ? 25 : 33, gap = w.size === 's' ? 11 : 14, L = flat ? W : H, D = flat ? H : W;
  // drawn as if the strip ran left to right, then turned for the upright sizes
  if (!flat) { g.translate(W, 0); g.rotate(Math.PI / 2); }
  g.beginPath(); g.moveTo(2, 1); g.lineTo(L - 5, 1); g.lineTo(L - 1, D - 1); g.lineTo(5, D - 1); g.closePath(); g.fillStyle = '#12110f'; g.fill(); g.save(); g.clip();
  g.fillStyle = '#1c1a17'; g.fillRect(0, side - 2, L, 1); g.fillRect(0, D - side + 1, L, 1);
  const e = side * .24; g.fillStyle = ink; g.font = `800 ${side * .235}px ${SANS}`; g.textBaseline = 'middle';
  const [m, z] = sheet(L * 2, D * 2); z.scale(2, 2); z.fillStyle = ink; z.textBaseline = 'middle'; const n = String(w.data.memories.length); let x = 14; const say = (t, y, f = `800 ${side * .25}px ${SANS}`) => { z.font = f; z.fillText(t, x, y); x += z.measureText(t).width; };
  say('Yaad 400', e); x += 16; z.beginPath(); z.moveTo(x, e - 3); z.lineTo(x + 6, e); z.lineTo(x, e + 3); z.fill(); x += 11; say(n, e); x += L * .16; say(name, e); x += 14; for (let i = 0; i < 22; i++) { const t = r() < .5 ? 1.2 : 2.4; z.fillRect(x, e - 3, t, 6); x += t + (r() < .5 ? 1.2 : 2.6); } if (x < L * .7) { x += 20; say('Do not open in daylight', e); }
  x = 22; say('14', D - e); x += L * .3; say('14A', D - e); x += L * .12; if (x < L * .72) say(flat ? 'Handle by the edges, like your husband' : 'Edges only', D - e, `500 ${side * .23}px ${MONO}`);
  wear(z, L, D, 5, 1.1); g.drawImage(m, 0, 0, L, D); scratches(g, L, D, 9, 10, 'rgba(233,229,218,.25)'); g.restore();
  g.globalCompositeOperation = 'destination-out'; const hw = side * .27, hh = side * .36, N = Math.round((L - 10) / (side * .62)), step = (L - 12) / N; for (let i = 0; i < N; i++) for (const y of [side * .47, D - side * .47 - hh]) { g.beginPath(); g.roundRect(6 + step * (i + .5) - hw / 2, y, hw, hh, 1.6); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = BONE; g.lineWidth = 1; if (w.settings.world !== 'spiral') g.strokeRect(gap - 2.5, side + 2 - 2.5, L - gap * 2 + 5, D - side * 2 - 4 + 5);
  const f = flat ? [gap, side + 2, L - gap * 2, D - side * 2 - 4] : [side + 2, gap, D - side * 2 - 4, L - gap * 2]; size = { w: f[2], h: f[3] }; ['x', 'y', 'w', 'h'].forEach((k, i) => $('.object').style.setProperty('--f' + k, f[i] + 'px'));
  const q = stage($('#grain'), f[2], f[3]); q.globalAlpha = .55; q.drawImage(relief(f[2], f[3], 3, { folds: 1, amp: .1, tooth: .16 }), 0, 0, f[2], f[3]); q.globalAlpha = 1; scratches(q, f[2], f[3], 4, 4, 'rgba(233,229,218,.28)');
}

async function draw(why, key) {
  const id = w.settings.world; items = dataNow();
  if (why === 'data' && world) { film(nameOf(id)); const pal = await colours(); world.setPalette(pal); world.setBoards?.(w.data.boards); world.setData(items); label(); if (!wants(performance.now())) { run(1600); if (document.hidden) settle(); } return; }
  if (why === 'settings' && key && key !== 'world') { film(nameOf(id)); return run(1200); }
  film(nameOf(id)); label(); if (world && shown === id) { world.resize(size.w, size.h, Math.min(2, devicePixelRatio || 1)); settle(); } else await build(id);
  run(why === 'first' ? 6000 : 2500);
}
function label() { const n = items.length; none.hidden = n > 0; none.textContent = 'Nothing lives here yet. Teach me one thing and it moves in.'; frame.setAttribute('aria-label', n ? `${nameOf(w.settings.world)}, ${n} ${n === 1 ? 'memory' : 'memories'}. Open Yaad.` : none.textContent); }

let held = null; const point = m => { cap.hidden = !m; if (m) { cap.replaceChildren(document.createTextNode((m.title || m.text).slice(0, 90)), el('small', '', [kind(m.type), ago(m)].filter(Boolean).join(', '))); cap.dir = 'auto'; } };
const hit = () => { try { return world?.hit(pointer.x, pointer.y) || null; } catch { return null; } };
frame.addEventListener('pointermove', e => { const b = frame.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; pointer.inside = true; over = true; if (!held) point(hit()); run(); });
frame.addEventListener('pointerleave', () => { pointer.inside = pointer.down = over = false; if (!held) point(null); run(1200); });
frame.addEventListener('click', () => { const m = hit(); held = m && held?.id !== m.id ? m : null; point(held); try { world?.focus(held); } catch { /* a world without a camera */ } run(1500); });
frame.addEventListener('dblclick', openApp); frame.addEventListener('keydown', e => { if (e.key === 'Enter') openApp(); if (e.key === 'Escape') { held = null; point(null); world?.focus(null); run(1200); } });
document.addEventListener('visibilitychange', () => run(800)); on('power', () => run(600));
extras.push({ id: 'home', label: 'Open Yaad', run: openApp });
start(draw);
