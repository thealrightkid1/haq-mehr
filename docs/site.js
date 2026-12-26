// site.js: one thing on screen at a time. the drawing lives in grow.js, scene.js, flora.js and posters.js.
import { Garden, glyphIndex } from './grow.js';
import { Bed, plant, clamp, lerp } from './flora.js';
import { DARK, NIGHT, SKY, garden, bouquet, mixLook } from './scene.js';
import { print, card } from './posters.js';
import { readLink } from './link.js';

const REPO = 'https://github.com/thealrightkid1/haq-mehr', LATEST = REPO + '/releases/latest/download/', ASK = 'Set this up for me please: ' + REPO;
const you = readLink(location.hash), NAME = you.name || 'Begum';
const $ = s => document.querySelector(s), stage = $('#stage'), cv = $('#c'), flies = $('#flies');
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), phone = () => innerWidth <= 820 || innerWidth <= innerHeight, ease = t => t * t * (3 - 2 * t);
const wantsCalm = matchMedia('(prefers-reduced-motion: reduce)').matches; let calm = wantsCalm, seq = 0, at = '';
document.body.classList.toggle('calm', calm); $('#m-motion').checked = !calm;

// ---------- the picture
let G = null, frameAt = 0, slow = 0, count = 0, moved = true, clock = 0, orbit = 0, settledAt = 0; const tweens = new Set();
function startPicture() {
  try { G = new Garden(cv, { font: '"Martian Mono", monospace', code: `${plant} ${garden}`, maxDpr: 1.5 }); } catch (e) { console.warn('No WebGL2, showing the prints instead.', e.message); G = null; document.body.classList.add('flat'); return; }
  G.look = DARK; G.pix = 0; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G = null; document.body.classList.add('flat'); });
  requestAnimationFrame(loop);
}
function loop(now) {
  if (!G) return; requestAnimationFrame(loop); const dt = frameAt ? now - frameAt : 16;
  const quiet = !tweens.size && at !== 'garden', gap = calm ? (moved || tweens.size ? 0 : 1e9) : at === 'boot' || at === 'vow' ? 90 : quiet ? 30 : 0; if (dt < gap - 4) return; frameAt = now;
  for (const t of [...tweens]) t(now); if (!calm) clock += Math.min(dt, 60) / 1000;
  if (!calm && gap === 0 && dt < 400) { slow += dt; if (++count === 24) { const avg = slow / count; if (avg > 27 && G.quality > .5) { G.quality = Math.max(.5, G.quality * .82); G.shadowEvery = 3; moved = true; } G.skyEvery = Math.max(2, Math.round(110 / avg)); slow = count = 0; } }
  G.resize(); if (orbit) { const a = Math.sin(clock * .32) * .34 * orbit, d = eyeZ; G.eye = [Math.sin(a) * d, .12 * orbit, Math.cos(a) * d]; }
  if (press[2] > .005 || ptrOn) { press[2] += ((ptrOn ? 1 : 0) - press[2]) * .09; press[0] += (ptrTo[0] - press[0]) * .16; press[1] += (ptrTo[1] - press[1]) * .16; G.ptr = press; moved = true; } else if (press[2]) { press[2] = 0; }
  G.draw(2 + clock); moved = false; if (at === 'garden') flap(clock);
}
const press = [0, 0, 0, 0], ptrTo = [0, 0]; let ptrOn = false;
const touch = e => { ptrTo[0] = e.clientX / innerWidth; ptrTo[1] = 1 - e.clientY / innerHeight; };
addEventListener('pointermove', e => { touch(e); if (e.pointerType === 'mouse') { ptrOn = canTouch; } }); addEventListener('pointerdown', e => { touch(e); press[0] = ptrTo[0]; press[1] = ptrTo[1]; ptrOn = canTouch; if (canTouch && e.target === cv) pluck(3 + Math.floor((1 - e.clientY / innerHeight) * 9), .05); });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') ptrOn = false; }); addEventListener('pointercancel', () => ptrOn = false); document.addEventListener('mouseleave', () => ptrOn = false); let canTouch = false;
addEventListener('resize', () => { moved = true; if (relayout) { clearTimeout(relayout.t); relayout.t = setTimeout(() => relayout?.(), 260); } }); let relayout = null;
// a promise that moves something. a new step stops all the old ones; a tap hurries them.
let hurry = false;
function tween(ms, fn, id = seq) { if (calm || !G) { fn(1); moved = true; return Promise.resolve(); } let t0 = 0, last = 0, p = 0; return new Promise(done => { const f = now => { if (id !== seq) { tweens.delete(f); return done(false); } if (!t0) { t0 = last = now; } p += Math.min(now - last, 70) / ms * (hurry ? 7 : 1); last = now; fn(clamp(p)); if (p >= 1) { tweens.delete(f); done(true); } }; tweens.add(f); }); }
cv.addEventListener('click', () => { if (tweens.size) hurry = true; });

// ---------- sound: a few soft strings and some air
let ac = null, out = null, wantSound = true;
function startSound() { if (ac || !wantSound) return; try { ac = new AudioContext(); out = ac.createGain(); out.gain.value = .8; const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = .37; fb.gain.value = .34; lp.type = 'lowpass'; lp.frequency.value = 1500; out.connect(ac.destination); out.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); fb.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < x.length; i++) { v = v * .985 + (Math.random() * 2 - 1) * .015; x[i] = v * Math.min(1, i / 8000, (x.length - i) / 8000); } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = .16; s.connect(g); g.connect(out); s.start(); } catch { ac = null; } }
const SCALE = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24, 26, 27];
function pluck(n = 0, vol = .09, when = 0) { if (!ac || !wantSound) return; const t = ac.currentTime + when, f = 146.8 * 2 ** (SCALE[clamp(n, 0, 12)] / 12); for (const [m, v, d] of [[1, 1, 1.9], [2.004, .3, 1], [3.01, .12, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; o.type = 'sine'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05); } }
const run = (notes, gap = .13, vol = .07) => notes.forEach((n, i) => pluck(n, vol, i * gap));

// ---------- stepping
let cur = null;
async function show(name, node) { const id = ++seq; hurry = false; at = name; relayout = null; canTouch = false; ptrOn = false; tweens.clear(); const old = cur; cur = node; if (old) { old.classList.add('out'); old.inert = true; if (!calm) await sleep(330); old.remove(); } if (id !== seq) return 0; node.classList.add('step', 'in'); stage.append(node); if (name !== 'garden') flies.replaceChildren(); return id; }
const focusOn = n => n?.focus({ preventScroll: true });
const button = (label, onclick, cls = '') => el('button', { type: 'button', className: cls, onclick }, label);
const clear = () => { if (!G) return; for (const b of [...G.beds]) G.remove(b); G.dropPixels(); if (G.fly) G.fly.t = 1; G.ink = 0; G.box = null; orbit = 0; };
function studio() { clear(); if (!G) return; Object.assign(G, { day: 0, look: DARK, eye: [0, 0, 5.2], aim: [0, 0, 0], fov: 2 * Math.atan(1 / 5.2), lightBox: 1.7, lightAim: [0, 0, 0], shift: [0, 0], shadowEvery: 1, pix: 0, paint: 0 }); moved = true; }

// coloured code. [text, class] pairs, one array per line
const K = 'k', S = 's', C = 'c', N = 'n';
function codeBlock(lines) { const pre = el('pre'); lines.forEach((l, i) => { for (const [t, c] of l) pre.append(el('span', { className: c || '' }, t)); if (i < lines.length - 1) pre.append('\n'); }); pre.setAttribute('aria-label', pre.textContent); return pre; }
async function type(pre, id, speed = 17) { if (calm) return true; const text = []; for (const s of pre.querySelectorAll('span')) { const t = s.textContent; s.textContent = ''; for (const ch of t) { const x = el('span', { className: 'off' }, ch); s.append(x); text.push(x); } }
  let t0 = performance.now(), i = 0; hurry = false; const skip = () => hurry = true; addEventListener('pointerdown', skip, { once: true }); while (i < text.length) { await new Promise(r => setTimeout(r, 16)); if (id !== seq) return false; const n = hurry ? text.length : Math.floor((performance.now() - t0) / speed); for (; i < Math.min(n, text.length); i++) { text[i].className = ''; if (i % 9 === 0) pluck(5 + i % 5, .012); } } removeEventListener('pointerdown', skip); hurry = false; return true; }

async function boot() {
  studio(); const pre = codeBlock([[['// nikkah.js', C]], [[`// for ${NAME}. written by her husband at 3am`, C]], [['']], [['const ', K], ['us = '], ['situationship', S], ['({ years: '], ['2', N], [' })']], [['us.status    '], [`// "it's complicated"`, C]], [['us.label     '], ['// undefined', C]], [['us.haqMehr   '], ['// null. she has noticed', C]], [['while ', K], ['(!us.married) '], ['ask', S], [`({ ${NAME} })`]], [['']], [['// nothing here is legally binding', C]]]);
  const row = el('div', { className: 'row' }), box = el('section', { className: 'boot' }, pre, row); const id = await show('boot', box); if (!id) return;
  const go = () => { startSound(); run([0, 3, 5]); vow(0); };
  if (!await type(pre, id, 21)) return;
  if (wantsCalm) { row.before(el('p', {}, 'Your device asks for less animation. This is mostly animation.')); row.append(button('Play it anyway', () => { setCalm(false); go(); }), button('Keep it calm', () => { setCalm(true); go(); }, 'ghost')); } else row.append(button('Run it', go)); focusOn(row.firstChild); prepare();
}
const ASKS = ["Do you accept this man, who spent two years calling it “seeing where things go”?", 'Do you accept him with his 47 open tabs, his camera roll and his opinions about fonts?', "Last one. After this it's in version control and nobody in this family knows how to revert."];
async function vow(i) {
  studio(); const rows = el('h1', { className: 'rows' }); rows.setAttribute('aria-label', `Qabool hai, ${i} of 3 said`); for (let k = 0; k < 3; k++) rows.append(el('span', { className: k < i ? 'yes' : '', ariaHidden: 'true' }, 'Qabool hai'));
  const say = async () => { yes.disabled = no.disabled = true; rows.children[i].className = 'yes'; run([i * 2, i * 2 + 2, i * 2 + 4, i * 2 + 5], .09, .09); const id = seq; await sleep(calm ? 500 : 1000); if (id === seq) flower([['gulab', 'genda'], ['motia', 'nargis'], ['surajmukhi']][i], 0, i); };
  const yes = button('Qabool hai', say), lines = ['Soch ke batati hoon', 'Ammi se pooch loon?', 'Network ka masla hai', 'Out of stock', 'Qabool hai']; let n = 0;
  const no = button(lines[0], () => { if (n === 4) return say(); no.textContent = lines[++n]; pluck(2, .06); if (n === 4) no.classList.add('tiny'); }, 'ghost');
  const box = el('section', { className: 'vow' }, rows, el('div', { className: 'ask' }, el('p', {}, ASKS[i]), el('div', { className: 'row' }, yes, no))); if (await show('vow', box)) focusOn(yes);
}

const FLOWER = {
  gulab: { name: 'Gulab', ink: .3, line: 'Forty-six petals, all of them maths. A bouquet would have been Rs 800.', h: 1.27, z: .66, tilt: .42, code: [[['const ', K], ['gulab = '], ['petals', S], ['('], ['46', N], [')']], [['gulab.colour = '], ['laal', N]], [['gulab.'], ['each', S], ['((petal, i) =>']], [['  petal.turn(i * '], ['137.5', N], ['))']], [[`give(gulab, ${NAME})`]]] },
  genda: { name: 'Genda', line: "She comes from a mehndi that hasn't happened. I counted 190 petals because the loop made me.", h: 1.22, z: .66, tilt: .5, code: [[['let ', K], ['genda = []']], [['while ', K], ['(genda.length < '], ['190', N], [')']], [['  genda.'], ['push', S], ['('], ['ruffle', S], ['(haldi))']], [['// for the mehndi. date: TBD', C]]] },
  motia: { name: 'Motia', line: "For your wrist, or the car mirror. You can't smell this one. I've complained to the browser.", h: 1.22, z: .62, tilt: .5, code: [[['const ', K], ['gajra = '], ['string', S], ['('], ['12', N], [')']], [['gajra.'], ['fill', S], ['(motia.'], ['white', S], [')']], [['try ', K], ['{ gajra.smell() }']], [['catch ', K], ['{ sorry() }']]] },
  nargis: { name: 'Nargis', line: 'Poets compare eyes to nargis. Yours look at kerning, so I kept the spacing even.', h: 1.24, z: .66, tilt: .35, code: [[['const ', K], ['eyes = '], ['nargis', S], ['({ petals: '], ['6', N], [' })']], [['for ', K], ['(const petal of eyes)']], [['  petal.'], ['space', S], ['(TAU / '], ['6', N], [')']], [['// checked the kerning. twice', C]]] },
  surajmukhi: { name: 'Surajmukhi', line: "You like spirals. Every seed turns 137.5 degrees from the last one and the spirals just turn up. I didn't draw them.", h: 1.25, z: .74, tilt: .2, code: [[['for ', K], ['(let i = 0; i < '], ['520', N], ['; i++)']], [['  seed.'], ['at', S], ['(']], [['    angle: i * '], ['137.5', N], [',']], [['    out: '], ['Math.sqrt', S], ['(i))']], [['// that is all of it', C]]] },
};
const prints = {}; const printOf = id => prints[id] ||= print(id);
function frame() { const W = innerWidth, H = innerHeight; if (phone()) { const h = Math.min(H * .53, (W - 40) / .75), w = h * .75; return [(W - w) / 2, H * .035, w, h]; } const h = Math.min(H * .84, W * .5), w = h * .75; return [W * .715 - w / 2, (H - h) / 2, w, h]; }
const rgb = c => (c.match(/[\d.]+/g) || [233, 229, 218]).slice(0, 3).map(x => x / 255);
async function flower(list, k, q) {
  const id = list[k], f = FLOWER[id]; studio(); const pre = codeBlock(f.code), box = el('section', { className: 'flower' }, pre), me = await show('flower', box); if (!me) return; let B = null;
  const next = () => { if (list[k + 1]) flower(list, k + 1, q); else if (q < 2) vow(q + 1); else handOver(); };
  const words = el('div', { className: 'words' }, el('h2', { className: f.name.length > 7 ? 'long' : '' }, f.name), el('p', {}, f.line), el('div', { className: 'row' }, button(id === 'surajmukhi' ? 'One more thing' : 'Next', next)));
  if (!G) { pre.remove(); const p = printOf(id); p.className = 'sheet'; box.append(p, words); return focusOn(words.querySelector('button')); }
  const lay = () => { const [x, y, w, h] = frame(), pp = G.perPixel(0), s = h * pp / 1.68, X = G.unproject(x + w / 2, y + h)[0], Y = G.unproject(x, y + h)[1]; G.box = [x / innerWidth, 1 - (y + h) / innerHeight, (x + w) / innerWidth, 1 - y / innerHeight]; const old = B, bed = new Bed(3); plant(bed, { species: id, x: X, y: Y - .1 * s, h: f.h * s, size: f.z * s, seed: 4, lean: 0, yaw: phone() ? .05 : -.12, tilt: f.tilt }); G.lightAim = [X, 0, 0]; G.lightBox = 1.35; B = G.plantBed(bed); if (old) { B.bloom = old.bloom; B.reveal = old.reveal; G.remove(old); } moved = true; return [X, Y + (.1 * s + f.h * s), s]; };
  G.setPrint(printOf(id)); G.ink = 0; const [hx, hy] = lay(); relayout = lay; B.reveal = 0; B.bloom = .1;
  if (!calm) { if (!await type(pre, me)) return; await sleep(260); if (me !== seq) return;
    // every letter leaves from exactly where it was typed
    const pp = G.perPixel(0), fs = parseFloat(getComputedStyle(pre).fontSize), from = [], chars = [], vis = []; for (const s of pre.querySelectorAll('span span')) { const ch = s.textContent; if (!ch.trim()) continue; const b = s.getBoundingClientRect(), p = G.unproject(b.left + b.width / 2, b.top + b.height / 2), c = rgb(getComputedStyle(s).color); from.push(p[0], p[1], 0, 0, ...c); chars.push(glyphIndex(ch)); vis.push(1); }
    const n0 = chars.length, n = phone() ? 1900 : 3000, F = new Float32Array(n * 7), cs = [], vs = []; for (let i = 0; i < n; i++) { const j = i % n0; F.set(from.slice(j * 7, j * 7 + 7), i * 7); cs.push(chars[j]); vs.push(i < n0 ? 1 : 0); }
    G.flight(F, G.scatter(B, n), cs, { text: true, visible: vs, cell: [fs * .845 * pp, fs * 1.362 * pp], hub: [hx, hy, 7] }); pre.className = 'gone'; run([0, 2, 4, 5, 7, 9], .34, .05);
    await tween(4600, t => { if (G.fly) G.fly.t = t; G.ink = clamp((t - .12) / .62); B.bloom = lerp(.1, 1, ease(clamp((t - .3) / .7))); B.reveal = t < .34 ? 0 : t < .62 ? .36 * (t - .34) / .28 : lerp(.36, 1, ease((t - .62) / .38)); }); if (me !== seq) return; }
  pre.remove(); G.ink = 1; B.bloom = B.reveal = 1; moved = true; canTouch = true; words.classList.add('late'); if (!calm) words.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease-out' }); box.append(words); focusOn(words.querySelector('button')); prepare();
}

// ---------- the bouquet comes in as pixels
let bunch = null, bunchBed = null, eyeZ = 5.2; const getBunch = () => bunch ||= bouquet();
async function handOver() {
  studio(); const box = el('section', { className: 'flower' }), me = await show('bouquet', box); if (!me) return; let pixels = 0;
  const data = getBunch(), make = () => el('div', { className: 'words' }, el('h2', { className: 'long' }, 'Fine. A bouquet.'), el('p', {}, `${data.heads} flowers, each a golden angle from the last${pixels ? `, built from ${Math.round(pixels / 100) * 100} pixels` : ''}. Delivery was free. You know the tradition.`), el('div', { className: 'row' }, button('Throw it', land)));
  if (!G) { const w = make(); box.append(w); return focusOn(w.querySelector('button')); }
  const B = bunchBed = G.plantBed(data, { mesh: { fine: G.mesh(12, 9) } }); B.reveal = 0; G.pix = 1; const lay = () => { const p = phone(); eyeZ = p ? 5.2 * Math.max(1.32, .8 / G.aspect) : 5.7; G.eye = [0, 0, eyeZ]; G.shift = p ? [0, .3] : [.36, .02]; G.look = { ...DARK, focus: eyeZ, codeC: [.87, 1, .1], bloom: .55 }; moved = true; }; lay(); relayout = lay;
  const P = G.pixels(null, G.scatter(B, phone() ? 42000 : 70000), { grid: phone() ? .031 : .027, hub: [0, .1, 0] }); pixels = P.n; orbit = calm ? 0 : 1;
  if (!calm) { run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], .4, .05); if (!await tween(6400, t => { P.t = t ** 1.15; G.shift[0] = phone() ? 0 : .36 * ease(clamp((t - .35) / .6)); })) return; if (!await tween(500, () => 0)) return; run([4, 6, 9, 11], .16, .08); if (!await tween(3400, t => { P.gone = t; B.reveal = ease(clamp((t - .04) / .96)); })) return; }
  B.reveal = 1; G.dropPixels(); moved = true; canTouch = true; const w = make(); box.append(w); if (!calm) w.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 600 }); focusOn(w.querySelector('button')); prepare();
}

// ---------- the field
const BEDS = ['grass', 'wild', 'far', 'crowd', 'edge', 'near', 'tree', 'twigs', 'blossom']; let field = null, fieldKind = ''; const getField = () => { const kind = phone() ? 'tall' : 'wide'; if (!field || fieldKind !== kind) { field = garden(innerWidth / innerHeight, { full: kind === 'tall' ? .85 : 1 }); fieldKind = kind; } return field; };
async function land() {
  const thrown = G && at === 'bouquet' && !calm; const box = el('section', { className: 'garden' }), me = await show('garden', box); if (!me) return;
  const say = () => { const go = button('And my haq mehr?', theCard); box.append(el('div', { className: 'say' }, el('h1', {}, `Nikkah mubarak, ${NAME}.`), el('p', {}, 'Official in every way except the legal, social and actual ones.')), el('div', { className: 'foot' }, G ? el('p', {}, "That's us by the river. Touch the flowers, they're still code underneath.") : el('span'), go)); box.className = 'step in garden'; focusOn(go); };
  if (!G) { document.body.style.background = '#0a1a3c'; return say(); }
  if (!G.brush) { G.horizon = .5; G.setSky(SKY); } const cast = thrown && bunchBed ? G.scatter(bunchBed, 9000) : null, eye0 = [...G.eye], shift0 = [...G.shift], fov0 = G.fov, look0 = G.look; if (!thrown) clear(); orbit = 0;
  const L = {}, sow = () => { const g = getField(); for (const k of BEDS) { if (L[k]) G.remove(L[k]); const B = L[k] = G.plantBed(g[k], k === 'near' ? { mesh: { fine: G.mesh(13, 10) } } : {}); B.flat = g[k].flat; B.shadow = !['grass', 'far', 'wild'].includes(k); } moved = true; }; sow(); relayout = () => { field = null; sow(); };
  G.shadowEvery = calm ? 1 : 3; const cam = t => { G.day = G.paint = t; G.look = mixLook(look0, NIGHT, t); G.eye = eye0.map((x, i) => lerp(x, [0, -.16, 5.2][i], t)); G.aim = [0, .1 * t, 0]; G.fov = lerp(fov0, .4, t); G.shift = shift0.map(x => x * (1 - t)); G.lightBox = lerp(1.7, 2.6, t); };
  if (calm) { cam(1); G.pix = 0; canTouch = true; return say(); }
  BEDS.forEach(k => { L[k].reveal = 0; L[k].bloom = .05; }); G.pix = 1;
  let P = null; if (cast) { const to = []; for (const [k, n] of [['near', 3400], ['crowd', 1800], ['wild', 1500], ['blossom', 900], ['grass', 1400]]) to.push(...G.scatter(L[k], n)); P = G.pixels(cast, new Float32Array(to), { hub: [0, .1, 0] }); for (let i = 1; i < 12; i++) pluck(12 - i, .05, i * .09); }
  const b = bunchBed; run([0, 2, 4, 5, 7, 9, 11, 12], .55, .06);
  if (!await tween(8200, t => { if (P) P.t = clamp(t / .62); if (b && thrown) b.reveal = 1 - ease(clamp(t / .09)); cam(ease(clamp((t - .08) / .5))); BEDS.forEach((k, i) => { const u = clamp((t - .3 - i * .055) / .24); L[k].reveal = ease(u); L[k].bloom = lerp(.05, 1, ease(clamp((t - .3 - i * .055) / .27))); }); if (t > .6 && !box.childElementCount) say(); })) return;
  if (b && thrown) G.remove(b); G.dropPixels(); BEDS.forEach(k => L[k].reveal = L[k].bloom = 1); G.pix = 0; canTouch = true; if (!box.childElementCount) say(); release();
}
let wings = []; function release() { if (calm) return; flies.replaceChildren(); wings = Array.from({ length: phone() ? 4 : 7 }, (_, i) => { const n = el('div', { className: 'fly' }, el('i', {}, '{'), el('i', {}, '}')); n.style.color = ['#dfff1b', '#e9e5da', '#ff8fa8'][i % 3]; n.style.fontSize = 18 + i * 3 + 'px'; flies.append(n); return [n, i * 1.9 + .4]; }); }
function flap(t) { for (const [n, p] of wings) { const x = (.5 + .47 * Math.sin(t * .13 + p * 2.3) * Math.cos(t * .05 + p)) * innerWidth, y = (.56 + .22 * Math.sin(t * .21 + p * 1.7) + .03 * Math.sin(t * 1.9 + p)) * innerHeight, a = 62 * Math.abs(Math.sin(t * (6 + p % 2) + p)); n.style.transform = `translate(${x}px,${y}px) rotate(${Math.sin(t * .4 + p) * 24}deg)`; n.children[0].style.transform = `rotateY(${a}deg)`; n.children[1].style.transform = `rotateY(${-a}deg)`; } }

// ---------- haq mehr, part one
async function theCard() {
  studio(); run([5, 3, 0], .12); const box = el('section', { className: 'two' }), flip = el('button', { type: 'button', className: 'card' }); let turned = false; const label = () => flip.setAttribute('aria-label', turned ? 'The back of the card. Turn it over' : 'A black card that says Rs 0. Turn it over'); label(); flip.append(card(NAME, false), card(NAME, true));
  flip.onclick = () => { turned = !turned; flip.classList.remove('live'); flip.style.setProperty('--turn', turned ? '180deg' : '0deg'); label(); pluck(turned ? 6 : 3, .07); };
  const pic = el('div', { className: 'cardbox pic' }, flip, el('p', { className: 'turn' }, 'It turns over.')); if (!calm) pic.addEventListener('pointermove', e => { const b = pic.getBoundingClientRect(); flip.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 34 + 'deg'); flip.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * 22 + 'deg'); });
  const wa = you.phone ? `https://wa.me/${you.phone}?text=${encodeURIComponent('Husband. The free week link, please.')}` : '';
  const start = you.pass ? el('a', { className: 'btn', href: you.pass, target: '_blank', rel: 'noopener noreferrer' }, 'Start my free week') : wa ? el('a', { className: 'btn', href: wa, target: '_blank', rel: 'noopener noreferrer' }, 'Ask him for the link') : null;
  box.append(el('div', {}, el('h2', {}, 'One Visa card. Balance: Rs 0.'), el('p', {}, "It's empty. You only need it to sign up for Claude and take your free week."), el('p', {}, "He'll send you the number himself. It isn't on this website because I love you."), !start && el('p', {}, 'He also has the link for the free week. Ask him for it.'), el('div', { className: 'row' }, start, button('What else did I get?', yaad, start ? 'ghost' : '')),
    el('p', { className: 'legal' }, "Cancel before day 7, or Claude will try to charge it and we'll both be embarrassed. The free week is Claude Pro, for people who have never paid for Claude. Sign-up may hold a small amount on the card for a moment, so an empty one can get declined. If that happens, tell him. He'll act surprised.")), pic);
  if (await show('card', box)) focusOn(box.querySelector('.btn') || box.querySelector('.row button'));
}
// ---------- part two
const WORLDS = [['spiral', 'Spiral', 'Everything it knows about you, wound up. This one opens first, obviously.'], ['garden', 'Garden', 'Each memory is a flower. Teach it something and one opens.'], ['sky', 'Night sky', 'Memories as stars. The bright ones are the ones you use.'], ['reef', 'Reef', 'Deep water, one light, and your opinions growing on a rock.'], ['city', 'City', 'Every window with a light on is something it remembers.'], ['mehndi', 'Mehndi', 'New ones go on dark and settle with time.'], ['brain', 'Brain', 'The classic. Slightly unsettling, as brains should be.'], ['wall', 'Wall of pins', 'Your references, pinned up where you can glare at them.']];
async function yaad() {
  studio(); const img = el('img', { alt: '', width: 1440, height: 900 }), cap = el('p'), list = el('ul', { className: 'worlds' }); const pick = i => { const [id, name, line] = WORLDS[i]; img.src = `worlds/${id}.webp`; img.alt = `${name}, one way of looking at your memory in Yaad`; cap.textContent = line; [...list.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };
  WORLDS.forEach(([, name], i) => list.append(el('li', {}, button(name, () => { pick(i); pluck(i, .06); })))); pick(0);
  const box = el('section', { className: 'two' }, el('div', {}, el('h2', {}, 'A memory that likes what you like.'), el('p', {}, 'This one is called Yaad. Feed it references, Pinterest boards and strong opinions. Claude or Codex remembers them every time you work.'), el('p', {}, 'My design rules are in there on loan. Overrule them, you will anyway.'), el('div', { className: 'row' }, button('Get it', getIt))), el('div', { className: 'pic' }, el('div', { className: 'mount' }, img, cap), list));
  if (await show('yaad', box)) focusOn(box.querySelector('.row button'));
}
const copy = async (text, b, done = 'Copied') => { let ok = true; try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); } const was = b.textContent; b.textContent = ok ? done : 'Select it by hand'; setTimeout(() => b.textContent = was, 1800); };
async function getIt() {
  studio(); const ua = navigator.userAgent, mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), mac = /Mac/.test(ua) && !mobile, dl = (label, file, cls) => el('a', { className: 'btn ' + cls, href: LATEST + file }, label);
  const list = [dl('Mac, Apple chip', 'Yaad-Mac-AppleSilicon.dmg', mac ? '' : 'ghost'), dl('Mac, Intel', 'Yaad-Mac-Intel.dmg', 'ghost'), dl('Windows', 'Yaad-Windows.exe', mac || mobile ? 'ghost' : '')]; if (!mac) list.unshift(list.pop());
  const send = button('Send it to my laptop', async e => { const b = e.currentTarget; if (navigator.share) { try { await navigator.share({ title: 'Yaad', url: location.href }); return; } catch (x) { if (x.name === 'AbortError') return; } } copy(location.href, b, 'Link copied'); }), cp = button('Copy', e => copy(ASK, e.currentTarget));
  const box = el('section', { className: 'get' }, el('h2', {}, mobile ? 'This part needs your laptop.' : 'Take it home.'), el('p', {}, mobile ? 'Yaad lives on a Mac or a Windows computer. Open this page there and the downloads will be waiting.' : 'Download it, open it, type your name. It asks before it touches anything.'), el('div', { className: 'row' }, ...(mobile ? [send] : list)), el('p', { className: 'or' }, 'Or paste this into Claude Code and let it do the work'), el('div', { className: 'line' }, el('code', {}, ASK), cp),
    el('p', { className: 'legal', style: undefined }, "Your computer will warn you that it can't check who made this. It was me, and I didn't pay for the certificate. On a Mac: try to open it once, then System Settings, Privacy & Security, Open Anyway. On Windows: More info, then Run anyway."), el('div', { className: 'row' }, button('Back to the garden', land, 'ghost'))); box.querySelector('.legal').style.marginTop = '24px';
  if (await show('get', box)) focusOn(box.querySelector('.row .btn, .row button'));
}

// ---------- get the next things ready while she reads
function prepare() { const jobs = ['gulab', 'genda', 'motia', 'nargis', 'surajmukhi'].filter(k => !prints[k]).slice(0, 2).map(k => () => printOf(k)); if (Object.keys(prints).length >= 3) jobs.push(getBunch, getField); const next = () => { const j = jobs.shift(); if (j) { j(); idle(next); } }, idle = f => (window.requestIdleCallback || (g => setTimeout(g, 200)))(f, { timeout: 1500 }); idle(next); }

// ---------- the one menu
const menu = $('#menu'), vb = $('#viewbtn'), openMenu = on => { menu.hidden = !on; vb.setAttribute('aria-expanded', on); }; vb.onclick = () => openMenu(menu.hidden); addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); vb.focus(); } }); addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#view')) openMenu(false); });
function setCalm(on) { calm = on; document.body.classList.toggle('calm', on); $('#m-motion').checked = !on; if (on) flies.replaceChildren(), wings = []; else if (at === 'garden' && canTouch) release(); moved = true; }
$('#m-sound').onchange = e => { wantSound = e.target.checked; if (wantSound) { startSound(); ac?.resume(); } else ac?.suspend(); }; $('#m-motion').onchange = e => setCalm(!e.target.checked); $('#m-print').onchange = e => { if (G) { G.print = +e.target.value; moved = true; } };
$('#m-skip').onclick = () => { openMenu(false); theCard(); }; $('#m-again').onclick = () => { openMenu(false); boot(); };
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : wantSound && ac.resume(); });

// ---------- go
await Promise.race([Promise.all([document.fonts.load('900 40px Archivo'), document.fonts.load('500 20px "Martian Mono"'), document.fonts.load('700 40px "Noto Nastaliq Urdu"', 'گلاب')]), sleep(4500)]).catch(() => 0);
startPicture(); boot();
export const dev = { flower, vow, handOver, land, theCard, yaad, getIt, get G() { return G; }, get at() { return at; }, get busy() { return tweens.size; }, get ready() { return canTouch; }, hurry: () => hurry = true };
