// app.js: the main window. One picture on black, a strip of words under it, and one sheet of paper when there is something to read.
import { api, live } from './api.js';
import { h, btn, icon, I, toggle, segment, select, range, longDate, ago, guessType, looksLikeLink, asLink } from './ui.js';
import { PALETTES, TYPES, TYPE_NAME, TYPE_PLURAL, resolvePalette, paletteFrom, swatches, contrast, readable } from './palettes.js';
import { Stage, WORLDS, toItems, still, loadWorld, defaults } from './stage.js';
import { Specimen } from './specimen.js';
import { TREATMENTS } from './press.js';
import { runSetup, Pages, PAGE, state as pageState, copyLine } from './setup.js';

const $ = id => document.getElementById(id), root = document.documentElement, Q = new URLSearchParams(location.search), phone = matchMedia('(max-width: 720px)');
const fontsIn = new Promise(ok => document.head.append(h('link', { rel: 'stylesheet', on: { load: ok, error: ok }, href: location.pathname.includes('/home/') ? '../app/widgets/fonts/fonts.css' : '/widgets/fonts/fonts.css' })));
if (window.yaad?.inApp) root.classList.add('inapp', window.yaad.platform === 'darwin' ? 'mac' : 'win');

const LEGAL = [
  'This memory is given as haq mehr by your husband (online). It has no resale value and neither does he.',
  'Any likeness to your actual thoughts is the whole point. Complaints go to the husband, who will agree with you.',
  'Printed on a screen in an edition of one. Do not fold, unless it is a widget, in which case go ahead.',
  'The husband accepts no liability for opinions about fonts stored in this device. He has several of his own.',
  'Marriage not verified. Memory verified. Please keep both away from clients who say make it pop.',
  'Terms and conditions were discussed for two years and then skipped at 3am.',
];
const DEF = { world: 'spiral', palette: 'acid', print: 'clean', grain: .4, text: 1, motion: 'auto', worlds: {} };
let D = { name: '', settings: {}, memories: [], boards: [], sources: [], stats: {} }, S = { ...DEF }, setup = null, widgets = [], sheet = null, over = null, opener = null, stage;
const gone = new Map();   // things she just threw away, kept until the undo runs out
const say = t => { $('say').textContent = ''; requestAnimationFrame(() => { $('say').textContent = t; }); };

// ---------- toasts
function toast(text, { act, label = 'Undo', ms = 6000, end } = {}) {
  let done = false, t; const el = h('div.toast', h('span', text), act ? btn(label, () => { act(); close(true); }) : null), close = quiet => { if (done) return; done = true; clearTimeout(t); el.remove(); if (!quiet) end?.(); };
  $('toasts').append(el); const arm = () => { clearTimeout(t); t = setTimeout(close, ms); }; el.addEventListener('pointerenter', () => clearTimeout(t)); el.addEventListener('pointerleave', arm); el.addEventListener('focusin', () => clearTimeout(t)); el.addEventListener('focusout', arm); arm(); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); return close;
}
const oops = e => toast(e?.message || 'That did not work.');

// ---------- settings
let saving, waiting = {};
function save(patch) { S = { ...S, ...patch }; Object.assign(waiting, patch); clearTimeout(saving); saving = setTimeout(() => { const p = waiting; waiting = {}; api.settings(p).catch(oops); }, 350); }
const systemCalm = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => S.motion === 'still' || S.motion !== 'move' && systemCalm.matches;
const pal = () => resolvePalette(S);
function dress() {
  const p = pal(), loudInk = contrast(p.loud, '#0B0B0A') > contrast(p.loud, '#F4F1E6') ? '#0B0B0A' : '#F4F1E6';
  for (const [k, v] of Object.entries({ '--loud': p.loud, '--on-loud': loudInk, '--loud-lit': readable(p.loud, '#0B0B0A', 4.6), '--text': S.text })) root.style.setProperty(k, v); root.classList.toggle('calm', calm());
}

// ---------- data
const shown = () => D.memories.filter(m => !gone.has(m.id)), boardsShown = () => D.boards.map(b => ({ ...b, pins: b.pins.filter(p => !gone.has(p.id)) })).filter(b => b.pins.length), memory = id => D.memories.find(m => m.id === id), item = id => items.find(i => i.id === id); let items = [];
function feed() { items = toItems(shown()); stage.setData(items, boardsShown()); empty(); }
let fetching;
async function refresh() { if (fetching) return fetching; return fetching = (async () => { const had = new Set(D.memories.map(m => m.id)); D = await api.data(); const fresh = had.size ? D.memories.filter(m => !had.has(m.id) && !mine.has(m.id)) : []; feed(); if (over?.redraw && !over.root.contains(document.activeElement?.closest?.('input,textarea,select'))) over.redraw(); if (sheet?.data) sheet.data(); if (fresh.length) toast(fresh.length === 1 ? `Learned: ${fresh[0].title}` : `Learned ${fresh.length} new things`, { label: 'Look', act: () => read(fresh[0].id) }); })().finally(() => { fetching = null; }); }
const mine = new Set();
function forget(kind, id, title) {
  gone.set(id, kind); feed(); over?.redraw?.(); const end = leaving => { if (!gone.has(id)) return; const f = kind === 'pin' ? api.removePin(id) : api.forget(id, leaving); f.then(() => { if (kind === 'pin') D.boards.forEach(b => { b.pins = b.pins.filter(p => p.id !== id); }); else D.memories = D.memories.filter(m => m.id !== id); gone.delete(id); }).catch(e => { gone.delete(id); feed(); oops(e); }); };
  leaving.set(id, end); toast(kind === 'pin' ? 'Pin removed.' : `Forgotten: ${title}`, { ms: 9000, act() { gone.delete(id); leaving.delete(id); feed(); over?.redraw?.(); say('Brought back'); }, end() { leaving.delete(id); end(); } });
}
const leaving = new Map(); addEventListener('pagehide', () => { for (const e of leaving.values()) e(true); if (Object.keys(waiting).length) api.settings(waiting).catch(() => {}); });

// ---------- the sheet of paper
function open(name, cls, build, { focus = true, keep } = {}) {
  if (!sheet) opener = document.activeElement; const el = $('sheet'), was = sheet; sheet = { name, close: null, data: null }; el.className = 'sheet ' + cls; const inner = h('div.scroll'); inner.append = (...k) => Element.prototype.append.apply(inner, k.flat().filter(x => x != null && x !== false)); el.replaceChildren(btn(icon(I.close, 20), () => shut(), 'x', { 'aria-label': 'Close' }), inner); const r = build(inner, sheet) || {}; el.hidden = false; document.body.dataset.sheet = name;
  if (!was || was.name !== name) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } if (focus) (r.focus || inner.querySelector('#sheet-title'))?.focus({ preventScroll: true }); if (!keep && name !== 'note') stage.focus(null); mark(); return inner;
}
function shut(back = true) { if (!sheet) return; const was = sheet; sheet = null; was.close?.(); $('sheet').hidden = true; delete document.body.dataset.sheet; stage.focus(null); mark(); if (back) (opener?.isConnected && opener !== document.body ? opener : $('stage')).focus({ preventScroll: true }); }
const title = (t, cls = '') => h('h2' + cls, { id: 'sheet-title', tabindex: '-1' }, t), two = (a, b) => [h('span', a), ' ', h('span.out', b)];
const byLine = m => { const who = m.by === 'husband' ? 'your husband, on loan' : m.by && m.by !== 'you' ? 'Claude or Codex, from something you said' : 'you'; return `Filed ${ago(m.created)}, ${longDate(m.created)}, by ${who}.${m.updated && Math.abs(new Date(m.updated) - new Date(m.created)) > 6e4 ? ` Changed ${ago(m.updated)}.` : ''}${m.project ? ` Belongs to ${m.project}.` : ''} Admissible in arguments between the parties only.`; };

function read(id) {
  const m = memory(id); if (!m) return; const p = pal(), it = item(id);
  open('note', 'note', (el, me) => {
    const size = m.title.length < 17 ? 'a' : m.title.length < 36 ? 'b' : m.title.length < 64 ? 'c' : 'd', body = h('div.text', m.text.split(/\n{2,}/).map(t => h('p', t))); const kin = shown().filter(x => x.type === m.type).sort((a, b) => a.created < b.created ? 1 : -1), at = kin.findIndex(x => x.id === id);
    const edit = () => { const a = h('textarea', { 'aria-label': 'The note', rows: '8' }); a.value = m.text; const done = btn('Save', async () => { const v = a.value.trim(); if (!v) return a.focus(); done.disabled = true; try { await api.update({ id, text: v }); m.text = v; m.updated = new Date().toISOString(); feed(); read(id); say('Saved'); } catch (e) { oops(e); done.disabled = false; } }, 'main'); body.replaceWith(a); acts.replaceChildren(done, btn('Cancel', () => read(id), 'second')); a.focus(); a.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) done.click(); if (e.key === 'Escape') { e.stopPropagation(); read(id); } }); };
    const acts = h('div.acts', btn('Edit', edit, 'main'), btn('Forget', () => { shut(); forget('memory', id, m.title); }, 'second'));
    el.append(h('p.kind', h('i', { style: { background: p.types[m.type] || p.ink } }), TYPE_NAME[m.type] || 'Note'), title(m.title, '.' + size), body, acts, h('p.legal', byLine(m)), kin.length > 1 ? h('div.turn', btn([icon(I.back, 18), 'Newer'], () => read(kin[at - 1].id), 'plain', { disabled: at < 1 }), h('span', `${at + 1} of ${kin.length}`), btn(['Older', icon(I.go, 18)], () => read(kin[at + 1].id), 'plain', { disabled: at > kin.length - 2 })) : null);
    me.data = () => { if (!memory(id)) shut(); };
  }); if (it && !over) stage.focus(it); say(m.title);
}
function readPin(id) {
  let p, B; for (const b of D.boards) for (const x of b.pins) if (x.id === id) { p = x; B = b.board; } if (!p) return;
  open('note', 'note pin', el => {
    const inks = h('div.inks'); if (p.src) swatches(p.src).then(cs => inks.append(...cs.map(c => btn('', async () => { try { await navigator.clipboard.writeText(c); toast(`${c} copied`); } catch { toast(c); } }, 'chip', { style: { background: c }, 'aria-label': `Copy ${c}`, title: c })))).catch(() => {});
    const others = D.boards.map(b => b.board), move = select('On the board', [...others.map(b => [b, b]), ['\u0001', 'A new board…']], B, async v => { let to = v; if (v === '\u0001') return naming(); await go(to); }), go = async to => { try { await api.movePin(id, to); await refresh(); toast(`Moved to ${to}`); readPin(id); } catch (e) { oops(e); } };
    const naming = () => { const f = h('input.line', { type: 'text', maxlength: '60', placeholder: 'Name the new board', 'aria-label': 'New board name', on: { keydown(e) { if (e.key === 'Enter' && f.value.trim()) go(f.value.trim()); } } }); move.replaceWith(h('div.withgo', f, btn('Move', () => f.value.trim() && go(f.value.trim()), 'main'))); f.focus(); };
    el.append(p.src ? h('img.plate', { src: p.src, alt: p.title || 'Pinned picture', width: p.w, height: p.h }) : h('div.plate.blank', 'The picture is still on its way.'), title(p.title || B, '.c'), p.note ? h('div.text', h('p', p.note)) : null, inks, move, h('div.acts', /^https?:/i.test(p.url || '') ? h('a.main', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, 'Where it came from') : null, btn('Remove', () => { shut(); forget('pin', id); }, 'second')), h('p.legal', `Pinned ${p.saved ? ago(p.saved) : 'at some point'}. This copy is for your eyes, the original belongs to whoever made it.`));
  });
}

// ---------- teach
function teach(start = {}) {
  open('teach', 'teach', el => {
    let file = null, type = null, url = null; const names = D.boards.map(b => b.board), last = localStorage.getItem('yaad-board');
    const area = h('textarea', { rows: '5', 'aria-label': 'What should it remember?', placeholder: 'I can’t stand…', value: start.text || '' }), pic = h('div.pic', { hidden: true }), kind = h('div.guess'), where = h('div.guess', { hidden: true }), sel = select('Sounds like', TYPES.map(t => [t, TYPE_NAME[t]]), 'fact', v => { type = v; }), box = sel.querySelector('select');
    const board = h('input.line', { type: 'text', list: 'boards', maxlength: '60', 'aria-label': 'Board', placeholder: 'Unsorted', value: start.board || (names.includes(last) ? last : names[0] || '') }), dl = h('datalist', { id: 'boards' }, names.map(n => h('option', { value: n }))); where.append(h('label.field.line', h('span.lab', 'Board'), board), dl); kind.append(sel);
    const go = btn('Remember it', () => submit(), 'main'), sort = () => { const link = !file && looksLikeLink(area.value); where.hidden = !(file || link); kind.hidden = !!(file || link) || !area.value.trim(); if (!type) box.value = guessType(area.value); go.textContent = file ? 'Pin the picture' : link ? (isBoard(area.value) ? 'Connect the board' : 'Pin the link') : 'Remember it'; area.placeholder = file ? 'A note about it, if you like' : 'I can’t stand…'; };
    const picture = f => { if (!f) return; if (!/^image\//.test(f.type)) return toast('That is not a picture I can read.'); if (f.size > 25e6) return toast('That picture is over 25 MB. Try a smaller one.'); file = f; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); pic.hidden = false; pic.replaceChildren(h('img', { src: url, alt: '' }), btn('Take it off', () => { file = null; pic.hidden = true; sort(); area.focus(); }, 'plain')); sort(); };
    const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, on: { change: () => { picture(pick.files[0]); pick.value = ''; } } });
    async function submit() {
      const text = area.value.trim(); if (!file && !text) return area.focus(); go.disabled = true; const b = board.value.trim() || 'Unsorted';
      try {
        if (file) { localStorage.setItem('yaad-board', b); await api.upload(file, b, file.name); if (text) { const r = await api.remember({ text, type: 'reference' }); r?.id && mine.add(r.id); } toast(`Pinned to ${b}.`); }
        else if (looksLikeLink(text)) { const link = asLink(text); if (isBoard(text)) { const r = await api.connect(link, board.value.trim() || undefined); toast(r?.note || `Connected. ${r?.count ?? r?.added ?? ''} pictures are coming in.`.replace('  ', ' ')); } else { await api.pin({ url: link, board: b }); toast(`Pinned to ${b}.`); } }
        else { const r = await api.remember({ text, type: type || guessType(text) }); r?.id && mine.add(r.id); toast('Remembered.', { label: 'Look', act: () => r?.id && read(r.id) }); }
        area.value = ''; file = null; type = null; pic.hidden = true; sort(); await refresh(); area.focus();
      } catch (e) { oops(e); } go.disabled = false;
    }
    area.addEventListener('input', sort); area.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }); area.addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => /^image\//.test(f.type)); if (f) { e.preventDefault(); picture(f); } });
    el.append(title(two('Teach it', 'something')), area, pic, kind, where, h('div.acts', go, btn('Add a picture', () => pick.click(), 'second'), pick), h('p.small', 'Type it, paste it, or drop a picture or a link anywhere on this window.'), h('p.legal', 'Things you say here can be brought up later, in your favour, by Claude. This is the only relationship in which that is a feature.'));
    sort(); if (start.file) picture(start.file); return { focus: area };
  });
}
const isBoard = u => /pinterest\.[a-z.]+\/[^/]+\/[^/?#]+|are\.na\/[^/]+\/[^/?#]+|\.rss\b|\/feed\/?$/i.test(u) && !/\/pin\/|pin\.it/i.test(u);

// ---------- search, which is also the plain list of everything
function search() {
  open('search', 'search', el => {
    let kind = '', q = '', n = 0; const input = h('input.huge', { type: 'search', placeholder: 'Search', 'aria-label': 'Search your memory', autocomplete: 'off', spellcheck: 'false' }), out = h('ul.list'), count = h('p.small', { role: 'status' }), counts = {}; for (const m of shown()) counts[m.type] = (counts[m.type] || 0) + 1;
    const row = (r, i) => { const col = r.kind === 'memory' ? pal().types[r.type] : r.tone || '#7d7a73'; return h('li', h('button', { type: 'button', on: { click() { r.kind === 'memory' ? read(r.id) : r.kind === 'pin' ? readPin(r.id) : plainText(r); } } }, h('i', { style: { background: col } }), h('b', r.title || 'Untitled'), h('span', r.kind === 'memory' ? r.text : r.kind === 'pin' ? 'A pin' + (r.text ? '. ' + r.text : '') : (r.kind === 'session' ? 'A conversation. ' : '') + (r.text || '')))); };
    const draw = list => { const more = list.length > 200; out.replaceChildren(...list.slice(0, 200).map(row)); count.textContent = !list.length ? (shown().length ? 'Nothing. Try a word you would have used.' : 'Nothing yet. Teach it something first.') : `${list.length} ${list.length === 1 ? 'thing' : 'things'}${more ? ', showing the newest 200' : ''}`; };
    const run = async () => { const me = ++n, base = shown().filter(m => !kind || m.type === kind).sort((a, b) => a.created < b.created ? 1 : -1).map(m => ({ ...m, kind: 'memory' })); if (!q) return draw(base); let r; try { r = (await api.search(q)).results || []; } catch { const w = q.toLowerCase(); r = base.filter(m => (m.title + ' ' + m.text).toLowerCase().includes(w)); } if (me !== n) return; draw(r.map(x => { const m = x.kind === 'memory' && memory(x.id); return m ? { ...m, kind: 'memory' } : x; }).filter(x => !gone.has(x.id) && (!kind || x.type === kind))); };
    let t; input.addEventListener('input', () => { q = input.value.trim(); clearTimeout(t); t = setTimeout(run, 130); }); input.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); out.querySelector('button')?.focus(); } if (e.key === 'Enter') out.querySelector('button')?.click(); });
    out.addEventListener('keydown', e => { const d = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (!d) return; e.preventDefault(); const x = document.activeElement.closest('li')?.[d]; x ? x.firstChild.focus() : d[0] === 'p' && input.focus(); });
    el.append(h('h2.sr', { id: 'sheet-title' }, 'Search'), input, select('Show', [['', `Everything (${shown().length})`], ...TYPES.filter(t => counts[t]).map(t => [t, `${TYPE_PLURAL[t]} (${counts[t]})`])], '', v => { kind = v; run(); }), count, out); run(); return { focus: input };
  });
}
function plainText(r) { open('note', 'note', el => { el.append(h('p.kind', r.kind === 'session' ? 'Conversation' : 'Note'), title(r.title || 'Untitled', '.c'), h('div.text', h('p', r.text || '')), h('p.legal', 'This one lives as a file in MemoryBase. Open the folder from Settings to read all of it.')); }); }

// ---------- the View menu
const stills = new Map(); let brewing = 0;
function view() {
  open('view', 'view', (el, me) => {
    const mounts = new Map(), grid = h('div.worlds', { role: 'radiogroup', 'aria-label': 'World' }, WORLDS.map(([id, nm]) => { const pic = h('span.pic'), b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.world === id), tabindex: S.world === id ? '0' : '-1', on: { click() { world(id); } } }, pic, h('span.nm', nm)); mounts.set(id, [b, pic]); return b; }));
    grid.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 2, ArrowLeft: -1, ArrowUp: -2 }[e.key]; if (!d) return; e.preventDefault(); const bs = [...grid.children], i = bs.indexOf(document.activeElement), t = bs[(i + d + bs.length) % bs.length]; t.focus(); t.click(); });
    const line = h('p.small'), opts = h('div.opts'), drawOpts = () => { const W = stage.W; mounts.forEach(([b], id) => { b.setAttribute('aria-checked', String(S.world === id)); b.tabIndex = S.world === id ? 0 : -1; }); if (!W || W.id !== S.world) { opts.replaceChildren(); line.textContent = ''; return; } line.textContent = W.line || ''; const cur = { ...defaults(W), ...S.worlds?.[W.id] }, set = (k, v) => { stage.setOptions({ [k]: v }); save({ worlds: { ...S.worlds, [W.id]: { ...S.worlds?.[W.id], [k]: v } } }); }; opts.replaceChildren(...(W.options || []).map(o => o.type === 'toggle' ? toggle(o.label, cur[o.key], v => set(o.key, v)) : o.type === 'range' ? range(o.label, { min: o.min, max: o.max, step: o.step, value: cur[o.key] }, v => set(o.key, v)) : o.values.length < 4 && o.values.reduce((s, [, t]) => s + t.length, 0) < 27 ? segment(o.label, o.values, cur[o.key], v => set(o.key, o.values.find(x => String(x[0]) === String(v))[0])) : select(o.label, o.values, cur[o.key], v => set(o.key, o.values.find(x => String(x[0]) === v)[0])))); }; me.options = drawOpts;
    const brew = async () => { const run = ++brewing, key = JSON.stringify(pal()) + items.length; for (const [id] of [...WORLDS].sort((a, b) => (b[0] === S.world) - (a[0] === S.world))) { const [b, pic] = mounts.get(id), k = id + key; try { if (!stills.has(k)) { await new Promise(r => setTimeout(r, 60)); if (run !== brewing || sheet !== me) return; if (stills.size > 40) stills.clear(); stills.set(k, await still(id, { palette: pal(), options: S.worlds?.[id], items: items.length > 300 ? items.slice(0, 300) : items, boards: boardsShown(), name: D.name })); } if (run !== brewing || sheet !== me) return; const c = document.createElement('canvas'), s = stills.get(k); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); pic.replaceChildren(c); } catch (e) { pic.replaceChildren(h('em', 'Not in this version')); b.classList.add('off'); } } };
    const pals = h('div.pals', { role: 'radiogroup', 'aria-label': 'Palette' }), drawPals = () => { const cur = pal(), list = [...PALETTES, ...(S.custom ? [{ ...resolvePalette({ palette: 'custom', custom: S.custom }), id: 'custom', name: S.custom.name || 'Yours' }] : [])]; pals.replaceChildren(...list.map(p => h('button', { type: 'button', role: 'radio', 'aria-checked': String(p.id === cur.id), on: { click() { recolour({ palette: p.id }); } } }, h('span.strip', { style: { background: p.ground } }, [p.loud, ...['like', 'person', 'decision', 'lesson', 'fact'].map(t => p.types[t])].map((c, i) => h('i', { style: { background: c, flexGrow: i ? 1 : 3 } }))), h('span.nm', p.name)))); };
    let bt; const recolour = patch => { save(patch); dress(); stage.setPalette(pal()); drawPals(); clearTimeout(bt); bt = setTimeout(brew, 900); };
    const from = D.boards.filter(b => b.pins.some(p => p.src)), mix = from.length ? select('Mix one from a board', [['', 'Pick a board'], ...from.map(b => [b.board, b.board])], '', async v => { const b = from.find(x => x.board === v); if (!b) return; say('Mixing'); const p = await paletteFrom(b.pins.filter(x => x.src).map(x => x.src), true).catch(() => null); if (!p) return toast('Could not read enough colour from that board.'); recolour({ palette: 'custom', custom: { ...p, name: b.board } }); }) : null;
    const press = () => stage.setPrint(S.print, S.grain);
    el.append(title(two('Look at it', 'another way')), grid, line, opts, h('h3', 'Printed'), h('div.press', { role: 'group', 'aria-label': 'Printed' }, segment('', TREATMENTS, S.print, v => { save({ print: v }); press(); })), range('Grain', { min: 0, max: 1, step: .05, value: S.grain }, v => { save({ grain: v }); press(); grain(); }), h('h3', 'Palette'), pals, mix, h('h3', 'Comfort'), segment('Text size', [[.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.32, 'Huge']], S.text, v => { save({ text: +v }); dress(); }), segment('Movement', [['auto', 'Ask my computer'], ['move', 'Move'], ['still', 'Keep still']], S.motion, v => { save({ motion: v }); dress(); showWorld(); }), h('div.acts', btn('Settings and connections', () => { shut(false); settings(); }, 'main')), h('p.legal', 'Changing how a memory looks does not change what happened. The husband has checked.'));
    drawOpts(); drawPals(); brew(); me.close = () => { brewing++; };
  }, {});
}
function world(id) { if (S.world === id && stage.world) return; save({ world: id }); showWorld(); sheet?.options?.(); }
const showWorld = () => stage.show(S.world, { palette: pal(), options: S.worlds?.[S.world], reduced: calm(), name: D.name });
const grain = () => { root.style.setProperty('--grain', S.print === 'clean' ? S.grain * .3 : 0); };

// ---------- boards and settings cover the picture
function cover(name, build) {
  shut(false); if (over) uncover(false); const el = $('over'), back = document.activeElement; over = { name, root: el, back }; el.className = 'over ' + name; el.hidden = false; stage.paused = true; $('stage').inert = true; $('note').inert = true; build(el, over); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); mark();
}
function uncover(focus = true) { if (!over) return; const o = over; over = null; o.close?.(); $('over').hidden = true; $('over').replaceChildren(); stage.paused = false; $('stage').inert = false; $('note').inert = false; stage.wake(); mark(); if (focus) (o.back?.isConnected && o.back !== document.body ? o.back : $('stage')).focus({ preventScroll: true }); }

function boards(first) {
  cover('boards', (el, me) => {
    let cur = first && D.boards.some(b => b.board === first) ? first : D.boards[0]?.board, busy = false; const head = h('div.names', { role: 'tablist', 'aria-label': 'Boards' }), wall = h('div.wall', { role: 'tabpanel', tabindex: '-1' }), tools = h('div.tools');
    const url = h('input.line', { type: 'url', placeholder: 'https://pinterest.com/you/a-board', 'aria-label': 'Link to a board or page', on: { keydown(e) { if (e.key === 'Enter') link(); } } }), put = btn('Connect', () => link(), 'main'), pick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, on: { async change() { const fs = [...pick.files]; pick.value = ''; await upload(fs, cur); } } });
    async function link() { const v = url.value.trim(); if (!looksLikeLink(v)) { url.focus(); return toast('Paste a link to a board or a page.'); } if (busy) return; busy = true; put.disabled = true; put.textContent = 'Looking'; const had = new Set(D.boards.map(b => b.board)); try { const r = isBoard(v) || !/\/pin\/|pin\.it|\.(jpe?g|png|webp|gif)(\?|$)/i.test(v) ? await api.connect(asLink(v)) : await api.pin({ url: asLink(v), board: cur }); url.value = ''; await refresh(); cur = D.boards.find(b => !had.has(b.board))?.board || r?.board || cur; toast(r?.note || (r?.error ? String(r.error) : `Connected${r?.added ?? r?.count ? `, ${r.added ?? r.count} pictures` : ''}.`)); draw(); } catch (e) { toast(e.message, { ms: 12000 }); } busy = false; put.disabled = false; put.textContent = 'Connect'; }
    function draw() {
      const list = boardsShown(); if (!list.some(b => b.board === cur)) cur = list[0]?.board; const b = list.find(x => x.board === cur), src = D.sources.filter(s => s.board === cur);
      head.replaceChildren(...list.map(x => h('button', { type: 'button', role: 'tab', 'aria-selected': String(x.board === cur), tabindex: x.board === cur ? '0' : '-1', on: { click() { cur = x.board; draw(); head.querySelector('[aria-selected=true]').focus(); wall.scrollTop = 0; } } }, x.board, h('sup', String(x.pins.length)))));
      tools.replaceChildren(...src.flatMap(s => [h('span', `${{ pinterest: 'From Pinterest', arena: 'From Are.na', feed: 'From a feed', folder: 'From a folder', eagle: 'From Eagle' }[s.kind] || 'Connected'}, last looked ${s.last_sync ? ago(s.last_sync) : 'never'}`), btn('Look again', async e => { const t = e.currentTarget; t.disabled = true; try { const r = await api.sync(); await refresh(); const bad = r?.results?.find(x => x.error); toast(bad ? bad.error : 'Up to date.'); } catch (x) { oops(x); } draw(); }, 'plain'), btn('Disconnect', async () => { try { await api.disconnect(s.id); await refresh(); toast('Disconnected. The pins you have stay here.'); draw(); } catch (x) { oops(x); } }, 'plain')]), btn('Add pictures', () => pick.click(), 'plain'));
      wall.replaceChildren(...(b ? [h('div.cols', b.pins.map((p, i) => h('button.pin', { type: 'button', 'aria-label': p.title || `Pin ${i + 1}`, style: { '--ar': `${p.w || 4} / ${p.h || 5}`, '--tone': p.tone || '#33322f' }, on: { click: () => readPin(p.id) } }, p.src ? h('img', { src: p.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : h('span', p.title))))] : [h('div.none', h('h2.rows2', h('span', 'No boards.'), ' ', h('span.out', 'Yet.')), h('p', 'Paste a link to a public Pinterest board or an Are.na channel up there. The pictures are copied to your computer, so they still work if the board disappears.'), btn('Add pictures from this computer', () => pick.click(), 'main'))]));
    }
    head.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const bs = [...head.children]; bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length]?.click(); });
    el.append(btn(icon(I.close, 20), () => uncover(), 'x', { 'aria-label': 'Close boards' }), h('div.top', head, h('div.bar', h('div.withgo', url, put), tools)), wall, pick); me.redraw = draw; draw(); (head.querySelector('[aria-selected=true]') || url).focus({ preventScroll: true });
  });
}
async function upload(files, board) { const f = files.filter(x => /^image\//.test(x.type)); if (!f.length) return toast('Those are not pictures I can read.'); let ok = 0; for (const x of f) try { await api.upload(x, board || 'Unsorted', x.name); ok++; } catch (e) { oops(e); } if (ok) { await refresh(); toast(`${ok} ${ok === 1 ? 'picture' : 'pictures'} pinned to ${board || 'Unsorted'}.`); over?.redraw?.(); } }

const env = () => ({ reduced: calm(), name: D.name, get setup() { return setup; }, get widgets() { return widgets; }, setName(v) { this.name = D.name = v; }, step: async (s, b) => { const r = await api.setupStep(s, b); if (r?.clients) setup = r; else setup = await api.setup(); return r || {}; }, widget: async w => { widgets = await api.widget(w); return widgets; }, app: async (a, v) => { const r = await api.app(a, v); if (r?.clients) setup = r; return r || {}; }, refresh: async () => { setup = await api.setup(); }, toast: (t, ms = 8000) => toast(t, { ms }), next() {} });
async function settings(at) {
  try { [setup, widgets] = await Promise.all([api.setup(), api.widgets().catch(() => [])]); } catch (e) { return oops(e); }
  cover('settings', (el, me) => {
    let pages = null; const e = env(), box = h('div.inside'); el.append(btn(icon(I.close, 20), () => uncover(), 'x', { 'aria-label': 'Close settings' }), box);
    const index = from => { pages?.destroy(); pages = null; e.flow = false; box.replaceChildren(h('div.index', h('h1.sr', 'Settings'), Object.keys(PAGE).map(id => h('button', { type: 'button', 'data-id': id, on: { click: () => page(id) } }, h('b', PAGE[id]), h('span', pageState(id, setup, widgets, D.name)))), h('p.legal', 'Everything on this list can be undone, including the husband. See Widgets.'))); (box.querySelector(`[data-id=${from}]`) || box.querySelector('button')).focus({ preventScroll: true }); };
    const page = id => { pages = new Pages(box, e); const head = () => h('p.where', h('button.back', { type: 'button', on: { click: () => index(id) } }, icon(I.back, 18), h('span', 'Settings'))); pages.render(id, head()); e.next = () => { toast('Saved.'); index(id); }; e.refresh = async () => { setup = await api.setup(); if (pages && !pages.dead && pages.id === id) pages.render(id, head(), true); }; };
    me.close = () => pages?.destroy(); me.stepBack = () => { if (!pages) return false; index(pages.id); return true; }; at ? page(at) : index();
  });
}

// ---------- nothing in it yet, or a world that would not open
let bloom = null;
function empty() {
  const el = $('note'), n = shown().length; if (el.dataset.why === 'world') return; if (n) { el.replaceChildren(); el.dataset.why = ''; bloom?.destroy(); bloom = null; return; } if (el.dataset.why === 'empty') return; el.dataset.why = 'empty';
  el.replaceChildren(h('div.nothing', h('h1.rows2', h('span', 'It knows'), ' ', h('span.out', 'nothing'), ' ', h('span', 'about you.')), h('p', 'Your husband has the same problem and it took him two years. This should be quicker. Start with one of these:'), h('div.starts', [['A colour you would fight for', 'I love '], ['A font you never want to see again', 'I can’t stand '], ['What you do first on a new project', 'I always start by ']].map(([t, s]) => btn([t, icon(I.go, 18)], () => { teach({ text: s }); const a = $('sheet').querySelector('textarea'); a.setSelectionRange(s.length, s.length); }))), h('p.or', 'Or open a new chat in Claude and say'), copyLine("let's do the first session", say)), h('div.plate', { 'aria-hidden': 'true' }, h('canvas'), h('i.cross')));
  if (innerWidth > 1000) Specimen.on(el.querySelector('canvas'), calm()).then(s => { if (el.dataset.why !== 'empty') return s.destroy(); bloom = s; s.show('surajmukhi', S.print); }).catch(() => el.querySelector('.plate')?.remove());
}
function trouble(id, why) {
  const el = $('note'), nm = WORLDS.find(w => w[0] === id)?.[1] || id; el.dataset.why = 'world'; const others = WORLDS.filter(w => w[0] !== id && w[0] !== 'wall');
  el.replaceChildren(h('div.nothing.short', h('h1.rows2', h('span', nm), ' ', h('span.out', why === 'missing' ? 'is missing' : 'fell over')), h('p', why === 'missing' ? 'This picture did not load. Your memories are fine, they are kept somewhere else.' : 'The picture stopped working. Your memories are fine, they are kept somewhere else.'), h('div.acts', btn('Try it again', () => showWorld(), 'main'), btn('Show another', () => { const i = others.findIndex(w => w[0] === (trouble.last || '')); world((trouble.last = others[(i + 1) % others.length][0])); }, 'second'))));
}

// ---------- the strip underneath
const NAV = [['teach', 'Teach', () => teach(), 't'], ['search', 'Search', () => search(), '/'], ['boards', 'Boards', () => boards(), 'b'], ['view', 'View', () => view(), 'v']];
function mark() { for (const b of $('nav').children) b.setAttribute('aria-expanded', String((sheet?.name || over?.name) === b.dataset.id)); }
const press = (id, f) => { if (sheet?.name === id) return shut(); if (over?.name === id) return uncover(); if (over && id !== 'boards') uncover(false); f(); };
$('nav').append(...NAV.map(([id, t, f, k]) => btn(t, () => press(id, f), '', { 'data-id': id, 'aria-keyshortcuts': k, title: `${t} (${k})` })));
addEventListener('keydown', e => {
  if (!$('setup').hidden) return; const typing = e.target.closest?.('input,textarea,select,[contenteditable]'); if (e.key === 'Escape') { if (sheet) shut(); else if (over) { if (!over.stepBack?.()) uncover(); } else if (!stage.safe(w => w.back?.())) stage.focus(null); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); press('search', search); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey) return; const n = NAV.find(x => x[3] === e.key.toLowerCase()); if (n) { e.preventDefault(); press(n[0], n[2]); }
});
// the picture can be walked with the arrow keys: newest first, Enter opens
let walk = -1; $('stage').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], list = [...items].sort((a, b) => a.created < b.created ? 1 : -1); if (d && list.length) { e.preventDefault(); walk = (walk + d + list.length) % list.length; const it = list[walk]; stage.focus(it); caption(it, true); say(`${TYPE_NAME[it.type]}: ${it.title}. ${walk + 1} of ${list.length}. Press Enter to read it.`); } else if (e.key === 'Enter' && list[walk]) read(list[walk].id); });
$('stage').addEventListener('blur', () => { if (walk >= 0 && !sheet) { caption(null); stage.focus(null); } walk = -1; });

function caption(it, still) {
  const c = $('caption'); if (!it) { c.hidden = true; return; } c.replaceChildren(h('i', { style: { background: it.color || pal().types[it.type] || pal().ink } }), h('span', it.title)); c.hidden = false; const r = $('stage').getBoundingClientRect(), w = c.offsetWidth, x = still ? r.width / 2 - w / 2 : stage.pointer.x + 18, y = still ? r.height - 60 : stage.pointer.y + 20; c.style.transform = `translate(${Math.round(Math.max(8, Math.min(r.width - w - 8, x > r.width - w - 8 ? stage.pointer.x - w - 14 : x)))}px,${Math.round(Math.min(r.height - 48, y))}px)`;
}

// ---------- dropping things on the window
let deep = 0; const files = e => [...(e.dataTransfer?.types || [])]; const useful = e => files(e).some(t => ['Files', 'text/uri-list', 'text/plain'].includes(t));
addEventListener('dragenter', e => { if (!useful(e) || !$('setup').hidden) return; e.preventDefault(); if (!deep++) document.body.classList.add('dropping'); }); addEventListener('dragleave', () => { if (deep && !--deep) document.body.classList.remove('dropping'); }); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); deep = 0; document.body.classList.remove('dropping'); if (!$('setup').hidden) return; const fs = [...e.dataTransfer.files], text = (e.dataTransfer.getData('text/uri-list').split('\n').find(x => x && x[0] !== '#') || e.dataTransfer.getData('text/plain')).trim(); if (over?.name === 'boards' && fs.length) return upload(fs, over.root.querySelector('[aria-selected=true]')?.firstChild.textContent); if (over) uncover(false); if (fs.length > 1) return upload(fs); if (fs[0]) teach({ file: fs[0] }); else if (text) teach({ text }); });
addEventListener('paste', e => { if (e.target.closest?.('input,textarea') || !$('setup').hidden || sheet?.name === 'teach') return; const f = [...e.clipboardData.files][0], t = e.clipboardData.getData('text/plain').trim(); if (f || t) { e.preventDefault(); if (over) uncover(false); teach(f ? { file: f } : { text: t }); } });

// ---------- paper, drawn once
function paper() {
  const n = 420, make = f => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d')); return `url(${c.toDataURL('image/png')})`; }; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  root.style.setProperty('--paper', make(g => { const d = g.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = r(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 255 : 0; d.data[i + 3] = r() * 16; } g.putImageData(d, 0, 0); g.fillStyle = '#0B0B0A'; for (let i = 0; i < 70; i++) { g.globalAlpha = .1 + r() * .5; const w = .4 + r() * r() * 1.8; g.beginPath(); g.ellipse(r() * n, r() * n, w, w * (.4 + r() * .6), r() * 3, 0, 7); g.fill(); } }));
  root.style.setProperty('--noise', make(g => { const d = g.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = r(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 240 : 0; d.data[i + 3] = r() * 190; } g.putImageData(d, 0, 0); }));
}

// ---------- begin
async function begin() {
  await Promise.race([fontsIn.then(() => Promise.all(['400 16px Archivo', '900 40px Archivo', '600 16px "Martian Mono"'].map(f => document.fonts.load(f).catch(() => {})))), new Promise(r => setTimeout(r, 1500))]); paper(); $('legal').textContent = LEGAL[Math.floor(Date.now() / 864e5) % LEGAL.length]; dress();
  stage = window.stage = new Stage($('stage'), { pick(it) { if (!it) { if (sheet?.name === 'note') shut(false); return; } if (it.pin) return readPin(it.pin.id); read(it.id); }, hover: it => caption(it), loading() { $('stage').setAttribute('aria-busy', 'true'); }, ready(id, W) { $('stage').removeAttribute('aria-busy'); $('stage').setAttribute('aria-label', `Your memory as ${W.name}. ${items.length} things. Use the arrow keys to go through them.`); if ($('note').dataset.why === 'world') { $('note').dataset.why = ''; $('note').replaceChildren(); } empty(); if (sheet?.options) sheet.options(); document.body.dataset.ready = '1'; }, failed(id, why) { trouble(id, why); document.body.dataset.ready = '1'; } });
  let first; try { const [d, s, w] = await Promise.all([api.data(), api.setup(), api.widgets().catch(() => [])]); D = d; setup = s; widgets = w; first = s.firstRun; } catch (e) { $('note').dataset.why = 'world'; $('note').replaceChildren(h('div.nothing.short', h('h1.rows2', h('span', 'Yaad is'), ' ', h('span.out', 'not answering')), h('p', 'The app behind this window did not reply. ' + (e.message || '')), h('div.acts', btn('Try again', () => location.reload(), 'main')))); return; }
  S = { ...DEF, ...D.settings, worlds: { ...D.settings?.worlds } }; for (const k of ['world', 'print', 'palette']) if (Q.get(k)) S[k] = Q.get(k); if (!WORLDS.some(w => w[0] === S.world)) S.world = 'spiral'; dress(); grain(); stage.setPrint(S.print, S.grain); feed();
  systemCalm.addEventListener('change', () => { dress(); showWorld(); });
  let t; api.events(() => { clearTimeout(t); t = setTimeout(() => refresh().catch(() => {}), 250); });
  if (first) { $('mount').inert = true; const e = env(); const keep = e.refresh; e.refresh = async () => { await keep(); e.redraw?.(); }; runSetup($('setup'), e, async () => { $('mount').inert = false; await refresh().catch(oops); showWorld(); $('stage').focus({ preventScroll: true }); }); document.body.dataset.ready = '1'; window.steps = e; }
  else { await showWorld(); const o = Q.get('open'); if (o) ({ teach, search, view, boards: () => boards(Q.get('board')), settings: () => settings(Q.get('page') || undefined), note: () => read(items[+Q.get('i') || 0].id), pin: () => readPin(D.boards[0].pins[+Q.get('i') || 0].id) })[o]?.(); }
}
if (!live) root.classList.add('dev');
begin();
