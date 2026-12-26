// site.js: one thing on screen at a time. every scene is a finished painting in paint/, so the visitor's graphics chip has almost nothing to do.
// the paintings themselves are made by art/studio.html.
import { card } from './posters.js';
import { readLink } from './link.js';

const REPO = 'https://github.com/thealrightkid1/haq-mehr', LATEST = REPO + '/releases/latest/download/', ASK = 'Set this up for me please: ' + REPO;
const you = readLink(location.hash), NAME = you.name || 'Begum', HIM = you.him;
const $ = s => document.querySelector(s), stage = $('#stage'), sky = $('#sky'), cv = $('#fx'), pen = cv.getContext('2d');
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = x => Math.max(0, Math.min(1, x)), ease = t => t * t * (3 - 2 * t);
const wantsCalm = matchMedia('(prefers-reduced-motion: reduce)').matches; let calm = wantsCalm, seq = 0, at = '';
document.body.classList.toggle('calm', calm); $('#m-motion').checked = !calm;

// ---------- the painting behind everything. 0 is the empty night, 3 is the whole garden
const shape = () => innerWidth / innerHeight < .85 ? 'tall' : 'wide'; let bg = null;
const picture = (src, ms = 6000) => { const im = new Image(); im.src = src; return Promise.race([im.decode().then(() => im), sleep(ms).then(() => im.complete && im.naturalWidth ? im : null)]).catch(() => null); };
function moving(src, loop) { const v = el('video', { muted: true, loop, playsInline: true, preload: 'auto', src }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.tabIndex = -1; return v; }
function backdrop(n, dim = false) {
  sky.classList.toggle('dim', dim); const kind = shape(); if (bg && bg.n === n && bg.kind === kind) return bg.ready; const old = bg, box = el('div', { className: 'bg' }), img = el('img', { alt: '', src: `paint/${kind}${n}.webp` }); box.append(img); const me = bg = { n, kind, box };
  me.ready = Promise.race([img.decode().catch(() => 0), sleep(5000)]).then(() => { if (bg !== me) return; sky.append(box); box.getBoundingClientRect(); box.classList.add('on'); setTimeout(() => old?.box.remove(), calm ? 0 : 1500); loopOn(); }); return me.ready;
}
function loopOn() { const me = bg; if (calm || !me || me.v || !me.box.isConnected || navigator.connection?.saveData) return; const v = me.v = moving(`paint/${me.kind}${me.n}.mp4`, true); v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.addEventListener('error', () => v.remove(), { once: true }); me.box.append(v); v.play().catch(() => {}); }
function loopOff() { if (bg?.v) { bg.v.remove(); bg.v = null; } }
addEventListener('resize', () => { if (bg && bg.kind !== shape()) backdrop(bg.n, sky.classList.contains('dim')); });

// ---------- little pieces of paint that fly about. an ordinary flat canvas, nothing clever
const parts = new Set(); let ticking = false;
function paper() { const w = innerWidth, h = innerHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; pen.clearRect(0, 0, w, h); }
function tick(now) { paper(); for (const f of [...parts]) f(now); if (parts.size) requestAnimationFrame(tick); else { ticking = false; paper(); } }
function fly(ms, draw) { const id = seq; if (calm) return Promise.resolve(id === seq); let t0 = 0; return new Promise(done => { const end = ok => { parts.delete(f); clearTimeout(net); done(ok); }, f = now => { if (id !== seq) return end(false); t0 ||= now; const t = clamp((now - t0) / ms); draw(t); if (t >= 1) end(true); }, net = setTimeout(() => end(id === seq), ms + 2500); parts.add(f); if (!ticking) { ticking = true; requestAnimationFrame(tick); } }); }
// cut a picture into squares, exactly where it sits on the page
function squares(img, want) {
  const b = img.getBoundingClientRect(), w = Math.round(b.width), h = Math.round(b.height), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, s = Math.max(8, Math.sqrt(w * h / want)), out = [];
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { const o = (Math.min(h - 1, Math.round(y + s / 2)) * w + Math.min(w - 1, Math.round(x + s / 2))) * 4; if (d[o + 3] < 20 && ![[0, 0], [s, 0], [0, s], [s, s]].some(([i, j]) => d[(Math.min(h - 1, Math.round(y + j)) * w + Math.min(w - 1, Math.round(x + i))) * 4 + 3] > 20)) continue; out.push({ x, y, r: Math.random(), q: Math.random(), k: `rgb(${d[o]},${d[o + 1]},${d[o + 2]})` }); }
  const copy = document.createElement('canvas'); copy.width = w; copy.height = h; copy.getContext('2d').drawImage(c, 0, 0); return { c: copy, s, out, x: b.left, y: b.top, w, h };
}
const STAR = ['#ffd84a', '#f7f0c8', '#9fd0ff', '#dfff1b'];
// squares arrive in a slow spiral, stars first and picture last, settling from the middle outwards
async function assemble(img, ms, want) {
  if (calm) { img.classList.add('on'); return true; } const S = squares(img, want), cx = S.x + S.w / 2, cy = S.y + S.h * .42, far = Math.hypot(S.w, S.h) / 2, big = Math.max(innerWidth, innerHeight);
  for (const p of S.out) { const dx = S.x + p.x - cx, dy = S.y + p.y - cy; p.d = Math.hypot(dx, dy); p.a = Math.atan2(dy, dx); p.t0 = .52 * (p.d / far) * .8 + p.q * .14; p.far = p.d + big * (.3 + .55 * p.r); p.col = STAR[Math.floor(p.r * 4)]; }
  const ok = await fly(ms, t => { for (const p of S.out) { const u = clamp((t - p.t0) / .4); if (u <= 0) continue; if (u >= 1) { pen.globalAlpha = 1; pen.drawImage(S.c, p.x, p.y, S.s, S.s, S.x + p.x, S.y + p.y, S.s + .6, S.s + .6); continue; } const e = 1 - (1 - u) ** 3, R = p.far + (p.d - p.far) * e, a = p.a + (1 - e) * 2.6, X = cx + Math.cos(a) * R, Y = cy + Math.sin(a) * R, z = S.s * (.35 + .65 * e); pen.globalAlpha = Math.min(1, u * 5); pen.fillStyle = u < .5 ? p.col : p.k; pen.fillRect(X, Y, z, z); } });
  if (ok) img.classList.add('on'); return ok;
}
// and leave the same way, falling
function burst(img, ms, want) { const S = squares(img, want); for (const p of S.out) { const a = Math.atan2(p.y - S.h * .4, p.x - S.w / 2) + (p.q - .5) * .8, v = .25 + p.r * .8; p.vx = Math.cos(a) * v * S.w * 1.5; p.vy = Math.sin(a) * v * S.h * .7 - S.h * .5; p.w = 5 + p.q * 9; }
  return fly(ms, t => { for (const p of S.out) { const X = S.x + p.x + p.vx * t + Math.sin(t * p.w + p.r * 9) * 18 * t, Y = S.y + p.y + p.vy * t + S.h * 2.1 * t * t; if (Y > innerHeight + 20) continue; pen.globalAlpha = clamp((1 - t) * 3); pen.fillStyle = p.k; const z = S.s * (1 - t * .35); pen.save(); pen.translate(X, Y); pen.rotate(t * p.w * (p.q - .5)); pen.fillRect(-z / 2, -z / 2, z, z * (.55 + .45 * Math.abs(Math.cos(t * p.w)))); pen.restore(); } }); }
const PETAL = ['#d3202c', '#f2b51d', '#fbf6ea', '#ef6d9c', '#ef8a1c', '#e8432f'];
function petals(n, make, ms) { const P = Array.from({ length: n }, (_, i) => ({ ...make(i), k: PETAL[i % 6], z: 5 + Math.random() * 7, r: Math.random() * 6.28, w: 1 + Math.random() * 2.5 })); return fly(ms, t => { const s = t * ms / 1000; for (const p of P) { const X = p.x + p.vx * s + Math.sin(s * p.w + p.r) * 16, Y = p.y + p.vy * s + (p.g || 0) * s * s; pen.save(); pen.translate(X, Y); pen.rotate(p.r + s * p.w * .6); pen.scale(1, .35 + .65 * Math.abs(Math.cos(s * p.w + p.r))); pen.globalAlpha = clamp((1 - t) * 4) * clamp(t * 12) * .95; pen.fillStyle = p.k; pen.beginPath(); pen.moveTo(-p.z, 0); pen.quadraticCurveTo(0, -p.z * .95, p.z, 0); pen.quadraticCurveTo(0, p.z * .95, -p.z, 0); pen.fill(); pen.strokeStyle = '#fff5'; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(-p.z * .7, 0); pen.lineTo(p.z * .7, -p.z * .15); pen.stroke(); pen.restore(); } }); }
const toss = (x, y) => petals(14, () => { const a = Math.random() * 6.28, v = 40 + Math.random() * 130; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 70 }; }, 2600);
async function drift() { const id = seq; while (id === seq && !calm) if (!await petals(innerWidth < 700 ? 9 : 16, () => ({ x: Math.random() * innerWidth * 1.1, y: -30 - Math.random() * innerHeight * .5, vx: -14, vy: 46 + Math.random() * 30 }), 16000)) return; }
let canTouch = false; addEventListener('pointerdown', e => { if (!canTouch || calm || e.target.closest('button,a,#view')) return; toss(e.clientX, e.clientY); pluck(3 + Math.floor((1 - e.clientY / innerHeight) * 9), .05); });

// ---------- sound: a few soft strings and some air
let ac = null, out = null, wantSound = true;
function startSound() { if (ac || !wantSound) return; try { ac = new AudioContext(); out = ac.createGain(); out.gain.value = .8; const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = .37; fb.gain.value = .34; lp.type = 'lowpass'; lp.frequency.value = 1500; out.connect(ac.destination); out.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); fb.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < x.length; i++) { v = v * .985 + (Math.random() * 2 - 1) * .015; x[i] = v * Math.min(1, i / 8000, (x.length - i) / 8000); } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = .16; s.connect(g); g.connect(out); s.start(); } catch { ac = null; } }
const SCALE = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24, 26, 27];
function pluck(n = 0, vol = .09, when = 0) { if (!ac || !wantSound) return; const t = ac.currentTime + when, f = 146.8 * 2 ** (SCALE[clamp(n, 0, 12)] / 12); for (const [m, v, d] of [[1, 1, 1.9], [2.004, .3, 1], [3.01, .12, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; o.type = 'sine'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05); } }
const run = (notes, gap = .13, vol = .07) => notes.forEach((n, i) => pluck(n, vol, i * gap));

// ---------- stepping
let cur = null;
async function show(name, node) { const id = ++seq; at = name; canTouch = false; const old = cur; cur = node; if (old) { old.classList.add('out'); old.inert = true; if (!calm) await sleep(330); old.remove(); } if (id !== seq) return 0; node.classList.add('step', 'in'); stage.append(node); return id; }
const focusOn = n => n?.focus({ preventScroll: true });
const button = (label, onclick, cls = '') => el('button', { type: 'button', className: cls, onclick }, label);

// coloured code. [text, class] pairs, one array per line
const K = 'k', S = 's', C = 'c', N = 'n';
function codeBlock(lines) { const pre = el('pre'); lines.forEach((l, i) => { for (const [t, c] of l) pre.append(el('span', { className: c || '' }, t)); if (i < lines.length - 1) pre.append('\n'); }); pre.setAttribute('aria-label', pre.textContent); return pre; }
let hurry = false; async function type(pre, id, speed = 17) { if (calm) return true; const text = []; for (const s of pre.querySelectorAll('span')) { const t = s.textContent; s.textContent = ''; for (const ch of t) { const x = el('span', { className: 'off' }, ch); s.append(x); text.push(x); } }
  let t0 = performance.now(), i = 0; hurry = false; const skip = () => hurry = true; addEventListener('pointerdown', skip, { once: true }); while (i < text.length) { await new Promise(r => setTimeout(r, 16)); if (id !== seq) return false; const n = hurry ? text.length : Math.floor((performance.now() - t0) / speed); for (; i < Math.min(n, text.length); i++) { text[i].className = ''; if (i % 9 === 0) pluck(5 + i % 5, .012); } } removeEventListener('pointerdown', skip); hurry = false; return true; }


async function boot() {
  backdrop(0); const pre = codeBlock([[['// nikkah.js', C]], [[`// for ${NAME}. written by ${HIM || 'her husband'} at 3am`, C]], [['']], [['const ', K], ['us = '], ['situationship', S], ['({ years: '], ['2', N], [' })']], [['us.status    '], ['// long story', C]], [['us.label     '], ['// she knows', C]], [['us.haqMehr   '], ['// coming (i swear)', C]], [['while ', K], ['(!us.married) '], ['ask', S], [`({ ${NAME} })`]], [['']], [['// ok bas. press the button', C]]]);
  const row = el('div', { className: 'row' }), box = el('section', { className: 'boot' }, el('div', { className: 'note' }, pre, row)); const id = await show('boot', box); if (!id) return;
  const go = () => { startSound(); run([0, 3, 5]); vow(0); }; prepare(['gulab', 'genda'], 1);
  if (!await type(pre, id, 21)) return;
  if (wantsCalm) { row.before(el('p', {}, 'Your device asks for less animation. This is mostly animation.')); row.append(button('Play it anyway', () => { setCalm(false); go(); }), button('Keep it calm', () => { setCalm(true); go(); }, 'ghost')); } else row.append(button('Run it', go)); focusOn(row.firstChild);
}
const ASKS = [`do you take ${HIM ? HIM.toLowerCase() : 'this man'}, who writes subpar experimental poems and will want to know what you thought?`, 'will you let him talk through the whole film and then ask you what happened?', 'everyone has gone quiet and the chai is getting cold. is it yes?'];
async function vow(i) {
  backdrop(i); const rows = el('h1', { className: 'rows', lang: 'ur', dir: 'rtl' }); rows.setAttribute('aria-label', `Qabool hai, ${i} of 3 said`); for (let k = 0; k < 3; k++) rows.append(el('span', { className: k < i ? 'yes' : '', ariaHidden: 'true' }, 'قبول ہے'));
  const say = async () => { yes.disabled = no.disabled = true; rows.children[i].className = 'yes now'; run([i * 2, i * 2 + 2, i * 2 + 4, i * 2 + 5], .09, .09); const id = seq; await sleep(calm ? 500 : 1200); if (id === seq) flower([['gulab', 'genda'], ['motia', 'nargis'], ['surajmukhi']][i], 0, i); };
  const yes = button('Qabool hai', say), lines = ['Soch ke batati hoon', 'Ammi se pooch loon?', 'Network ka masla hai', 'Out of stock', 'Qabool hai']; let n = 0;
  const no = button(lines[0], () => { if (n === 4) return say(); no.textContent = lines[++n]; pluck(2, .06); if (n === 4) no.classList.add('tiny'); }, 'ghost');
  const box = el('section', { className: 'vow' }, rows, el('p', { className: 'ask' }, ASKS[i]), el('div', { className: 'row' }, yes, no)); if (await show('vow', box)) focusOn(yes); prepare([['gulab', 'genda'], ['motia', 'nargis'], ['surajmukhi', 'bunch']][i], Math.min(2, i + 1));
}

const SAYS = { gulab: 'A red rose painted in front of its poster', genda: 'A marigold painted in front of its poster', motia: 'Arabian jasmine painted in front of its poster', nargis: 'A white narcissus painted in front of its poster', surajmukhi: 'A sunflower painted in front of its poster' };
async function flower(list, k, q) {
  const id = list[k]; backdrop(Math.min(2, q + 1)); const img = await picture(`paint/${id}.webp`) || el('img', { src: `paint/${id}.webp` }); img.alt = SAYS[id]; img.className = 'poster'; const box = el('section', { className: 'flower' }, img), me = await show('flower', box); if (!me) return;
  run([0, 2, 4, 5, 7, 9], .3, .05); if (!await assemble(img, 3400, innerWidth < 700 ? 1500 : 2600)) return;
  const next = () => { if (list[k + 1]) flower(list, k + 1, q); else if (q < 2) vow(q + 1); else handOver(); }, row = el('div', { className: 'row' }, button(id === 'surajmukhi' ? 'One more thing' : 'Next', next)); box.append(row); canTouch = true; focusOn(row.firstChild);
}

// ---------- the bouquet comes in as pixels
let thrown = null;
async function handOver() {
  backdrop(2); prepareFilm(); const img = await picture('paint/bunch.webp') || el('img', { src: 'paint/bunch.webp' }); img.alt = 'A bouquet of roses, marigolds, narcissus and a lotus'; img.className = 'bunch'; const h = el('h2', {}, `For you, ${NAME}.`), box = el('section', { className: 'hand' }, h, img); const me = await show('bouquet', box); if (!me) return;
  run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], .34, .05); if (!await assemble(img, 5200, innerWidth < 700 ? 2100 : 3800)) return; run([4, 6, 9, 11], .16, .08);
  const row = el('div', { className: 'row' }, button('Throw it', async e => { e.currentTarget.disabled = true; if (!calm) { const id = seq; img.classList.add('up'); for (let i = 1; i < 12; i++) pluck(i, .05, i * .05); await sleep(900); if (id !== seq) return; thrown = img; } garden(true); })); box.append(row); canTouch = true; focusOn(row.firstChild);
}

// ---------- the garden
let film = null; function prepareFilm() { if (calm || navigator.connection?.saveData) return; const kind = shape(); if (film?.kind === kind) return; film = { kind, v: moving(`paint/${kind}-film.mp4`, false) }; film.v.load(); picture(`paint/${kind}3.webp`); }
async function garden(grow) {
  const box = el('section', { className: 'garden' }), img = thrown; thrown = null; const me = ++seq; at = 'garden'; const old = cur; cur = box; if (old) { old.inert = true; old.classList.add('out'); }
  if (img) burst(img, 2600, innerWidth < 700 ? 700 : 1400); run([0, 2, 4, 5, 7, 9, 11, 12], .5, .06);
  const F = grow && !calm && film?.kind === shape() ? film.v : null; film = null; let played = false;
  if (F) { F.classList.add('film'); sky.append(F); played = await Promise.race([new Promise(r => { F.addEventListener('playing', () => r(true), { once: true }); F.addEventListener('error', () => r(false), { once: true }); }), F.play().then(() => true, () => false), sleep(3500).then(() => false)]); if (me !== seq) return F.remove(); if (played) { sky.classList.remove('dim'); F.classList.add('on'); await sleep(4300); if (me !== seq) return F.remove(); } else F.remove(); }
  if (!played) await backdrop(3); old?.remove(); if (me !== seq) return; box.classList.add('step', 'in'); stage.append(box); const go = button('And my haq mehr?', theCard);
  box.append(el('div', { className: 'say' }, el('h1', {}, `Nikkah mubarak, ${NAME}.`), el('p', {}, 'i am told none of this would hold up in court. i did ask.')), el('div', { className: 'foot' }, el('p', {}, 'that is us by the river. i am the one pretending to look at the boats. you can touch the flowers.'), go)); focusOn(go); canTouch = true; drift();
  if (played) { await Promise.race([new Promise(r => F.addEventListener('ended', r, { once: true })), sleep(5000)]); await backdrop(3, sky.classList.contains('dim')); await sleep(1500); F.remove(); }
}

// ---------- haq mehr, part one
async function theCard() {
  const art = await picture('paint/card.webp', 2500);
  backdrop(3, true); run([5, 3, 0], .12); const box = el('section', { className: 'two' }), flip = el('button', { type: 'button', className: 'card' }); let turned = false; const label = () => flip.setAttribute('aria-label', turned ? 'The back of the card. Turn it over' : 'A painted card with your name on it. Turn it over'); label(); flip.append(card(NAME, false, art), card(NAME, true, art));
  flip.onclick = () => { turned = !turned; flip.classList.remove('live'); flip.style.setProperty('--turn', turned ? '180deg' : '0deg'); label(); pluck(turned ? 6 : 3, .07); };
  const pic = el('div', { className: 'cardbox pic' }, flip, el('p', { className: 'turn' }, 'It turns over.')); if (!calm) pic.addEventListener('pointermove', e => { const b = pic.getBoundingClientRect(); flip.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 34 + 'deg'); flip.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * 22 + 'deg'); });
  const wa = you.phone ? `https://wa.me/${you.phone}?text=${encodeURIComponent('husband. the link, please.')}` : '';
  const start = you.pass ? el('a', { className: 'btn', href: you.pass, target: '_blank', rel: 'noopener noreferrer' }, 'Start my free week') : wa ? el('a', { className: 'btn', href: wa, target: '_blank', rel: 'noopener noreferrer' }, 'Ask me for the link') : null;
  box.append(el('div', {}, el('h2', {}, 'Haq mehr (part one)'), el('p', {}, 'for your free week. look at us, sharing a card already.'), el('p', {}, 'i\'ll send the number separately, like a spy.'), !start && el('p', {}, 'also text me for the link (yes this is on purpose)'), el('div', { className: 'row' }, start, button('What else did I get?', yaad, start ? 'ghost' : '')),
    el('p', { className: 'legal' }, 'please cancel before day 7 or the week turns into a paid plan. it is claude pro, and it is only for people who have never had a paid plan before. claude may place a small hold when you sign up and the card might not go through. if it doesn\'t, tell me.')), pic);
  if (await show('card', box)) focusOn(box.querySelector('.btn') || box.querySelector('.row button'));
}
// ---------- part two
const WORLDS = [['spiral', 'Spiral', 'for obvious reasons'], ['garden', 'Garden', 'go on, tell it something'], ['sky', 'Night sky', 'can\'t see this many from my roof'], ['reef', 'Reef', 'fish not included'], ['city', 'City', 'someone\'s always awake. usually me'], ['mehndi', 'Mehndi', 'don\'t touch it, it\'s wet'], ['brain', 'Brain', 'it\'s a brain, idk'], ['wall', 'Wall of pins', 'all the stuff you saved and forgot about']];
async function yaad() {
  backdrop(3, true); const img = el('img', { alt: '', width: 1440, height: 900 }), cap = el('p'), list = el('ul', { className: 'worlds' }); const pick = i => { const [id, name, line] = WORLDS[i]; img.src = `worlds/${id}.webp`; img.alt = `${name}, one way of looking at your memory in Yaad`; cap.textContent = line; [...list.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };
  WORLDS.forEach(([, name], i) => list.append(el('li', {}, button(name, () => { pick(i); pluck(i, .06); })))); pick(0);
  const box = el('section', { className: 'two' }, el('div', {}, el('h2', {}, 'Haq mehr (part two)'), el('p', {}, 'it is called yaad. you show it your references and your pinterest boards, you tell it which green you cannot stand, and claude or codex will still know about the green next week.'), el('p', {}, 'my design rules are in there too. ignore them, you\'re better at this.'), el('div', { className: 'row' }, button('Get it', getIt))), el('div', { className: 'pic' }, el('div', { className: 'mount' }, img, cap), list));
  if (await show('yaad', box)) focusOn(box.querySelector('.row button'));
}
const copy = async (text, b, done = 'Copied') => { let ok = true; try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); } const was = b.textContent; b.textContent = ok ? done : 'Select it by hand'; setTimeout(() => b.textContent = was, 1800); };
async function getIt() {
  backdrop(3, true); const ua = navigator.userAgent, mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), mac = /Mac/.test(ua) && !mobile, dl = (label, file, cls) => el('a', { className: 'btn ' + cls, href: LATEST + file }, label);
  const list = [dl('Mac, Apple chip', 'Yaad-Mac-AppleSilicon.dmg', mac ? '' : 'ghost'), dl('Mac, Intel', 'Yaad-Mac-Intel.dmg', 'ghost'), dl('Windows', 'Yaad-Windows.exe', mac || mobile ? 'ghost' : '')]; if (!mac) list.unshift(list.pop());
  const send = button('Send it to my laptop', async e => { const b = e.currentTarget; if (navigator.share) { try { await navigator.share({ title: 'Yaad', url: location.href }); return; } catch (x) { if (x.name === 'AbortError') return; } } copy(location.href, b, 'Link copied'); }), cp = button('Copy', e => copy(ASK, e.currentTarget));
  const box = el('section', { className: 'get' }, el('h2', {}, mobile ? 'This part needs your laptop.' : 'Take it home.'), el('p', {}, mobile ? 'yaad only lives on a mac or a windows computer. open this page there and it will be where you left it.' : 'download it, open it, type your name. it\'ll ask before it does anything, i checked.'), el('div', { className: 'row' }, ...(mobile ? [send] : list)), el('p', { className: 'or' }, 'or give this to claude code and go get chai'), el('div', { className: 'line' }, el('code', {}, ASK), cp),
    el('p', { className: 'legal', style: undefined }, "your computer is going to be dramatic about this. it was me, i made it, it's fine. on a mac: try to open it once, then System Settings, Privacy & Security, Open Anyway. on windows: More info, then Run anyway."), el('div', { className: 'row' }, button('Back to the garden', () => garden(false), 'ghost'))); box.querySelector('.legal').style.marginTop = '24px';
  if (await show('get', box)) focusOn(box.querySelector('.row .btn, .row button'));
}


// ---------- get the next things ready while she reads
function prepare(names, n) { const go = () => { for (const x of names) picture(`paint/${x}.webp`); picture(`paint/${shape()}${n}.webp`); }; (window.requestIdleCallback || (g => setTimeout(g, 300)))(go, { timeout: 1500 }); }

// ---------- the one menu
addEventListener('keydown', () => document.body.classList.add('keys')); addEventListener('pointerdown', () => document.body.classList.remove('keys'));
const menu = $('#menu'), vb = $('#viewbtn'), openMenu = on => { menu.hidden = !on; vb.setAttribute('aria-expanded', on); }; vb.onclick = () => openMenu(menu.hidden); addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); vb.focus(); } }); addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#view')) openMenu(false); });
function setCalm(on) { calm = on; document.body.classList.toggle('calm', on); $('#m-motion').checked = !on; if (on) loopOff(); else { loopOn(); if (at === 'garden' && canTouch) drift(); } }
$('#m-sound').onchange = e => { wantSound = e.target.checked; if (wantSound) { startSound(); ac?.resume(); } else ac?.suspend(); }; $('#m-motion').onchange = e => setCalm(!e.target.checked);
$('#m-skip').onclick = () => { openMenu(false); theCard(); }; $('#m-again').onclick = () => { openMenu(false); boot(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && !calm) bg?.v?.play().catch(() => {}); if (!ac) return; document.hidden ? ac.suspend() : wantSound && ac.resume(); });

// ---------- go
await Promise.race([Promise.all([document.fonts.load('900 40px Archivo'), document.fonts.load('500 20px "Martian Mono"'), document.fonts.load('700 40px "Noto Nastaliq Urdu"', 'قبول ہے')]), sleep(4000)]).catch(() => 0);
boot();
export const dev = { flower, vow, handOver, garden, theCard, yaad, getIt, get at() { return at; } };
