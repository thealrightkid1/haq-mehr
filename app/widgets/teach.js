// teach.js: a slip off a pad. Write on it, paste or drop pictures on it, and it is filed. Enter keeps, Escape puts it away.
import { start, box, w, $, el, on, post, upload, close, TYPES, extras, openApp } from './lib/yaad.js';
import { BLACK, BONE, SANS, outline, relief, rng, sheet, stage, straight, torn, trace, wear } from './lib/print.js';

const root = document.documentElement, ta = $('textarea'), sel = $('select'), msg = $('#msg'), go = $('#keep'), pics = $('#pics'), object = $('.object');
const NAMES = { 'how-i-work': 'How I work', like: 'Things I like', dislike: 'Things I can\'t stand', idea: 'Ideas', history: 'History', decision: 'Decisions', lesson: 'Lessons', person: 'People', fact: 'Facts', reference: 'References' };
const PROMPTS = ['I hate drop shadows on text because', 'Remember that the client said', 'I love it when a poster', 'Never let me use this font again:', 'Good idea at a red light:', 'Things to steal from old matchboxes:'];
let files = [], busy = false, type = 'like', board = '';
const LINK = /^https?:\/\/\S+$/i, max = () => w.size === 's' ? 1 : w.size === 'm' ? 2 : 3;

function options() {
  const asPin = files.length || LINK.test(ta.value.trim()), set = asPin ? [['', 'New pins'], ...w.data.boards.map(b => [b.board, b.board])] : TYPES.map(t => [t, NAMES[t]]);
  sel.replaceChildren(...set.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); sel.value = asPin ? board : type; $('#hint').textContent = asPin ? 'Pin to' : 'File under';
}
let last = null; function update() { const pin = !!files.length || LINK.test(ta.value.trim()); if (pin !== last) { last = pin; options(); } go.disabled = busy || !(files.length || ta.value.trim()); ta.placeholder = files.length ? 'Say what you like about it' : hintText; }
let hintText = PROMPTS[0];
function show() {
  pics.replaceChildren(...files.slice(0, max()).map((f, i) => { const b = el('button'), c = el('canvas'); b.type = 'button'; b.setAttribute('aria-label', `Remove ${f.name || 'picture'}`); const h = box().h * .38, g = stage(c, Math.min(h * 1.3, h * f.img.naturalWidth / f.img.naturalHeight), h), k = Math.max(c.width / f.img.naturalWidth, c.height / f.img.naturalHeight); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(f.img, (c.width - f.img.naturalWidth * k) / 2, (c.height - f.img.naturalHeight * k) / 2, f.img.naturalWidth * k, f.img.naturalHeight * k); b.style.setProperty('--ph', h + 'px'); b.append(c); b.addEventListener('click', () => { URL.revokeObjectURL(f.img.src); files.splice(i, 1); show(); ta.focus(); }); return b; }));
  if (files.length > max()) pics.append(el('b', '', `+${files.length - max()}`)); update();
}
async function take(list) {
  const got = [...list].filter(f => f.type.startsWith('image/')); if (!got.length) return false; msg.textContent = '';
  for (const f of got.slice(0, 12)) { if (f.size > 24e6) { msg.textContent = 'That picture is over 24 MB. Export a smaller one.'; continue; } const img = new Image(); img.src = URL.createObjectURL(f); try { await img.decode(); files.push(Object.assign(f, { img })); } catch { msg.textContent = 'I can\'t open that one. Try a PNG or JPEG.'; } }
  show(); ta.focus(); return true;
}
async function keep() {
  const text = ta.value.trim(); if (busy || !(text || files.length)) return; busy = true; update(); go.textContent = 'Keeping'; msg.textContent = '';
  try {
    if (files.length) { const many = files.length > 1; let n = 0; while (files.length) { const f = files[0]; n++; await upload(f, board, text ? text.replace(/\s+/g, ' ').slice(0, 120) + (many ? ` ${n}` : '') + '.img' : f.name); URL.revokeObjectURL(f.img.src); files.shift(); } if (text.length > 120) await post('memory', { text, type: 'reference' }); }
    else if (LINK.test(text)) await post('pin', { url: text, board: board || undefined });
    else await post('memory', { text, type });
    ta.value = ''; last = null; hintText = PROMPTS[Math.random() * PROMPTS.length | 0]; show(); stamp(); $('[role=status]').textContent = 'Kept';
    if (w.settings.after === 'close') setTimeout(close, 950);
  } catch (e) { msg.textContent = e.message; show(); } finally { busy = false; go.textContent = 'Keep it'; update(); }
}
let off; function stamp() { clearTimeout(off); object.classList.remove('kept'); object.getBoundingClientRect(); object.classList.add('kept'); off = setTimeout(() => object.classList.remove('kept'), 1250); }

function draw(why) {
  const { w: W, h: H } = box(), S = Math.round(H * .3), g = stage($('.paper'), W, H), r = rng(5); object.style.setProperty('--s', S + 'px');
  // a stub, a line of holes, and an edge where the sheet was pulled off the pad
  trace(g, outline(1, 1, W - 2, H - 2, [(a, b) => torn(a, b, r, 6), straight, straight, straight])); g.fillStyle = BONE; g.fill(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = BLACK; g.fillRect(0, 0, S, H);
  g.drawImage(relief(W, H, 31, { folds: 4, amp: .17, tooth: .1, reach: 50 }), 0, 0, W, H); g.globalCompositeOperation = 'destination-out'; for (let y = 9; y < H; y += 9) { g.beginPath(); g.arc(S, y, 1.7, 0, 7); g.fill(); }
  const st = $('#stub div'), fs = H * .194; st.style.fontSize = fs + 'px'; st.replaceChildren(...[0, 1].map(i => el('span', i ? 'on' : '', 'Teach it')));
  const [m, z] = sheet(420, 184); z.scale(2, 2); z.strokeStyle = z.fillStyle = '#E3211C'; z.lineWidth = 5; z.strokeRect(5, 5, 200, 82); z.lineWidth = 1.3; z.strokeRect(11, 11, 188, 70); z.font = `900 58px ${SANS}`; z.textAlign = 'center'; z.textBaseline = 'middle'; z.fillText('Kept', 105, 48, 176); wear(z, 210, 92, 12, 3.2); stage($('#stamp'), 210, 92).drawImage(m, 0, 0, 210, 92);
  if (why === 'first') last = null; else if (why === 'data') options(); show();
}
$('form').addEventListener('submit', e => { e.preventDefault(); keep(); });
ta.addEventListener('input', () => { msg.textContent = ''; update(); });
ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); keep(); } });
sel.addEventListener('change', () => { if (last) board = sel.value; else type = sel.value; ta.focus(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing) close(); });
addEventListener('paste', e => { if ([...e.clipboardData.files].some(f => f.type.startsWith('image/'))) { e.preventDefault(); take(e.clipboardData.files); } });
let depth = 0; addEventListener('dragenter', () => { depth++; root.classList.add('over'); paint(true); }); addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; root.classList.remove('over'); paint(false); } });
const paint = inv => { $('.paper').style.filter = inv ? 'invert(1) grayscale(1)' : ''; };
addEventListener('drop', async e => {
  depth = 0; root.classList.remove('over'); paint(false); const d = e.dataTransfer, url = d.getData('text/uri-list').split('\n').find(l => /^https?:/i.test(l)), text = d.getData('text/plain');
  if (await take(d.files)) return; if (url || text) { ta.value = [ta.value.trim(), (url || text).trim()].filter(Boolean).join('\n'); ta.focus(); update(); } else if (d.files.length) msg.textContent = 'I only take pictures and words.';
});
on('summoned', () => ta.focus());
extras.push({ id: 'home', label: 'Open Yaad', run: openApp });
start(draw).then(() => ta.focus());
