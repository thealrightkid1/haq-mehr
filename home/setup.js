// setup.js: the first-run screens, one question at a time. The same screens are the Settings pages later.
import { h, btn, toggle, icon, I } from './ui.js';
import { Specimen } from './specimen.js';

export const STEPS = ['name', 'apps', 'rules', 'talks', 'bypass', 'widgets', 'done'];
const FLOWER = { name: ['gulab'], apps: ['nargis'], rules: ['surajmukhi'], talks: ['motia', 'copy'], bypass: ['lala', 'infrared'], widgets: ['genda'], done: ['kanwal'], login: ['motia'], shortcut: ['nargis', 'negative'], files: ['genda', 'copy'], remove: ['lala', 'negative'] };
export const PAGE = { name: 'Your name', apps: 'Connected apps', rules: 'Design rules', talks: 'Conversations', bypass: 'Bypass permissions', widgets: 'Widgets', login: 'Start with the computer', shortcut: 'Teach shortcut', files: 'Your files', remove: 'Leaving' };
const FIRST = "let's do the first session";

export function copyLine(text, say) {
  const label = h('span.do', 'Copy'); let t; const b = h('button.copyline', { type: 'button', 'aria-label': 'Copy: ' + text, on: { async click() { try { await navigator.clipboard.writeText(text); label.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents(q); const s = getSelection(); s.removeAllRanges(); s.addRange(r); label.textContent = 'Selected'; } say?.('Copied'); clearTimeout(t); t = setTimeout(() => { label.textContent = 'Copy'; }, 2200); } } }); const q = h('q', text); b.append(q, label); return b;
}
const rows = (...r) => r.map(([t, o]) => h('span' + (o ? '.out' : ''), t));
const legal = t => h('p.legal', t);

/** what one screen says and does. env: {setup, widgets, step(name, body), refresh(), toast(msg), next(), flow, name} */
export function screen(id, env) {
  const S = env.setup, act = async (fn, el) => { try { el && (el.disabled = true); return await fn(); } catch (e) { env.toast(e.message || 'That did not work.'); } finally { el && (el.disabled = false); } };
  const go = (label, fn, cls = 'main') => { const b = btn(label, async () => { const ok = await act(async () => (await fn?.()) ?? true, b); if (ok) env.next(); }, cls); return b; };
  const yesno = (yes, no, on, put) => env.flow ? null : toggle(yes, on, async (v, b) => { const ok = await act(async () => { await put(v); return true; }); if (!ok) b.set(!v); await env.refresh(); });

  if (id === 'name') {
    const input = h('input.huge', { type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your name', placeholder: 'Your name', value: env.name || '' }); input.dataset.first = '';
    const save = async () => { const v = input.value.trim(); if (!v) { input.focus(); env.toast('Type a name first. Any name.'); return false; } await env.step('name', { name: v }); env.setName(v); return true; };
    const b = go(env.flow ? 'That is me' : 'Save', save); input.addEventListener('keydown', e => { if (e.key === 'Enter') b.click(); });
    return { title: rows(['What do I'], ['call you?', 1]), body: [input, legal('By typing a name you accept this memory as haq mehr. Gifts given by a husband who exists only online cannot be returned to a shop.')], foot: [b] };
  }
  if (id === 'apps') {
    const none = !S.clients.some(c => c.found);
    const list = h('div.rows', S.clients.map(c => toggle(c.name, c.connected, async (v, b) => { const r = await act(() => env.step('connect', { client: c.id, on: v })); if (!r) b.set(!v);  await env.refresh(); }, { disabled: !c.found && !c.connected, note: c.connected ? 'Connected. ' + (c.note || 'Start a new chat to use it.') : c.found ? 'Found on this computer' : 'Not found on this computer' })));
    return { title: rows(['Who should'], ['remember you?', 1]), body: [h('p', none ? 'I looked for Claude and Codex and found neither. Install one, open it once, then look again.' : 'Yaad keeps the memory. These apps read it while you work and add to it when you teach them something.'), list, btn('Look again', async (e) => { await act(() => env.refresh(), e.currentTarget); }, 'plain'), legal('Connecting adds one entry called yaad to that app’s settings, after a copy of the old file goes into .yaad/backups. Claude Code is also told it may use Yaad without asking each time. Switching it off takes it all out again.')], foot: [env.flow && go(S.clients.some(c => c.connected) ? 'Continue' : 'Skip for now')] };
  }
  if (id === 'rules') {
    const on = S.skills.length > 0 && S.skills.every(s => s.installed), put = async v => { const r = await env.step('skills', { on: v }); for (const n of r?.notes || []) env.toast(n); };
    return { title: rows(['My design'], ['rules, on loan', 1]), body: [h('p', 'Your husband has opinions about design and wrote them down. With these on, Claude looks at real references before it draws, and checks its own work before it shows you.'), h('p', 'Your taste wins whenever we disagree. That is one of the rules.'), S.skills.length ? h('p.small', 'Skills in the box: ' + S.skills.map(s => String(s.name).replace(/-/g, ' ')).join(', ') + '.') : null, yesno('Borrow his rules', '', on, put), legal('Puts skill folders where Claude and Codex look for them, and a short marked note in their instructions file. Turning it off removes both, except skills you have edited, which are yours now.')], foot: env.flow ? [go('Borrow them', () => put(true)), go('No thanks', () => on ? put(false) : null, 'second')] : [] };
  }
  if (id === 'talks') {
    const st = S.saving, on = typeof st === 'object' ? !!st?.on : !!st, ready = st !== undefined, cc = S.clients.find(c => c.id === 'claude-code'), put = async v => { const r = await env.step('saving', { on: v }); if (r?.note) env.toast(r.note, 12000); };
    return { title: rows(['Keep your'], ['chats?', 1]), body: [h('p', 'If you say yes, a cleaned copy of each Claude Code chat is saved on this computer when the chat ends, so you can find it here later.'), h('p', 'Yaad cuts out keys, passwords and card numbers when it recognises them. It can miss one, so treat the folder like a diary.'), !cc?.connected ? h('p.small', 'This needs Claude Code to be connected.') : !ready ? h('p.small', 'This version of the app cannot save conversations yet.') : null, yesno('Keep my conversations', '', on, put), legal('Off unless you turn it on. The copies live in MemoryBase/Sessions, your husband cannot see them and he has been told it is none of his business.')], foot: env.flow ? [go('Don’t keep them', () => on ? put(false) : null), cc?.connected && ready ? go('Keep them', () => put(true), 'second') : null] : [] };
  }
  if (id === 'bypass') {
    const on = S.bypass?.on, wrap = h('div.risk'), cc = S.clients.find(c => c.id === 'claude-code');
    const off = go(env.flow ? 'No thanks' : 'Turn it off', async () => { if (on) { await env.step('bypass', { on: false }); if (!env.flow) env.toast('Off. Claude asks first again.'); } return true; });
    if (on) wrap.append(h('p.state', 'It is on right now.')); else {
      const arm = btn('Turn on bypass', async () => { const r = await act(() => env.step('bypass', { on: true, understood: true }), arm); if (r) { if (r.note) env.toast(r.note, 14000); await env.refresh(); if (env.flow) env.next(); else env.toast('On. You can turn it off on this page.'); } }, 'danger'); arm.disabled = true;
      const tick = h('input', { type: 'checkbox', on: { change() { arm.disabled = !tick.checked; } } }); wrap.append(h('details', h('summary', 'I want it anyway'), h('label.tick', tick, h('span', 'I have read this. Claude may run commands and change files without asking me.')), arm));
    }
    return { title: rows(['Let Claude'], ['stop asking?', 1]), body: [h('p', 'Normally Claude asks before it runs a command or changes a file. Bypass permissions switches that off.'), h('p', 'It is faster. It also means a bad web page or file could trick Claude while nobody is checking. Saying no is completely fine, and you can change your mind here later.'), !cc?.found ? h('p.small', 'This only affects Claude Code, which is not on this computer.') : h('p.small', 'This only affects Claude Code.'), env.flow || cc?.found || on ? wrap : null, legal('Off by default. Yaad never turns this on by itself and neither does your husband.')], foot: [env.flow || on ? off : null] };
  }
  if (id === 'widgets') {
    const list = env.widgets || [];
    return { title: rows(['Small things'], ['for your desktop', 1]), body: [list.length ? h('div.rows', list.map(w => toggle(w.name, w.open, async (v, b) => { if (!await act(() => env.widget({ id: w.id, open: v }))) b.set(!v); else w.open = v; }, { note: w.line }))) : h('p', 'There are no widgets in this version.'), legal('Drag them anywhere. Right-click one to change its size or close it. If you close the husband he will find out eventually.')], foot: [env.flow && go('Continue')] };
  }
  if (id === 'done') return { title: rows(['Qabool'], ['hai.', 1]), body: [h('p', `Yaad is yours${env.name ? ', ' + env.name : ''}. Open a new chat in Claude or Codex and say this first:`), copyLine(FIRST), h('p', 'It takes about five minutes. You show it things you love, it writes them down, and they turn up here.'), legal('This concludes the ceremony. Nothing here is recognised by any court, embassy or auntie.')], foot: [go('Open my memory', () => env.step('done', {}))] };
  if (id === 'login') return { title: rows(['Start with'], ['the computer', 1]), body: [h('p', 'Yaad opens quietly when you log in, so widgets are where you left them.'), toggle('Open when I log in', S.login, async (v, b) => { if (!await act(() => env.app('login', v))) b.set(!v); await env.refresh(); }), legal('Your husband also claims he starts early.')], foot: [] };
  if (id === 'shortcut') {
    const mac = /darwin|mac/i.test(S.platform + navigator.platform), nice = a => String(a || 'None').replace(/CommandOrControl|CmdOrCtrl/g, mac ? 'Cmd' : 'Ctrl').replace(/Command/g, 'Cmd').replace(/Control/g, 'Ctrl').replace(/\bAlt\b/g, mac ? 'Option' : 'Alt').split('+').join(' + ');
    const b = h('button.keys', { type: 'button', 'aria-label': 'Change the shortcut, now ' + nice(S.shortcut), on: { click() { b.textContent = 'Press the new keys'; b.classList.add('on'); b.addEventListener('keydown', take); }, blur() { b.removeEventListener('keydown', take); b.classList.remove('on'); b.textContent = nice(S.shortcut); } } }, nice(S.shortcut));
    const take = async e => { if (e.key === 'Tab') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return b.blur(); if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; const m = [(mac ? e.metaKey : e.ctrlKey) && 'CommandOrControl', mac && e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean), k = /^Key(.)$/.exec(e.code)?.[1] || /^Digit(.)$/.exec(e.code)?.[1] || (e.code === 'Space' ? 'Space' : /^F\d+$/.test(e.key) ? e.key : null); if (!k || (!m.some(x => x !== 'Shift') && !/^F\d/.test(k))) { env.toast('Use Ctrl, Cmd or Alt with a letter, a number or Space.'); return; } const v = [...m, k].join('+'); if (await act(() => env.app('shortcut', v))) { await env.refresh(); env.toast(nice(v) + ' opens the teach box from anywhere.'); } b.blur(); };
    return { title: rows(['Teach it from'], ['anywhere', 1]), body: [h('p', 'This opens the small teach box over whatever you are doing. Click the keys to change them.'), b, legal('If another app already owns those keys, that app wins and you will have to choose again.')], foot: [] };
  }
  if (id === 'files') return { title: rows(['Everything is'], ['a file you own', 1]), body: [h('p', 'Notes, boards and saved chats are ordinary files in a folder called MemoryBase. Open them in any text editor, or keep a copy somewhere safe.'), btn('Open the folder', e => act(() => env.app('open-vault'), e.currentTarget), 'main'), btn('Move it somewhere else', async e => { await act(async () => { await env.app('move-vault'); await env.refresh(); }, e.currentTarget); }, 'second'), S.vault ? h('p.small', 'It is at ' + S.vault) : null, legal('There is no account and no server of mine. Whatever Claude or Codex reads from your memory during a chat does go to Anthropic or OpenAI, like anything you type to them.')], foot: [] };
  return { title: rows(['Leaving'], ['is allowed', 1]), body: [h('p', 'Before you uninstall Yaad, take it out of the other apps. This disconnects Claude and Codex, returns the design rules and turns off bypass if it is on. Your memories stay where they are.'), (() => { const b = btn('Disconnect everything', () => act(async () => { if (S.saving?.on) await env.step('saving', { on: false }); for (const c of S.clients) if (c.connected) await env.step('connect', { client: c.id, on: false }); if (S.skills.some(s => s.installed)) await env.step('skills', { on: false }); if (S.bypass?.on) await env.step('bypass', { on: false }); await env.refresh(); env.toast('Disconnected. You can uninstall Yaad now, or connect it again.'); }, b), 'danger'); return b; })(), btn('Quit Yaad', () => act(() => env.app('quit')), 'plain'), legal('MemoryBase stays on your computer until you delete it yourself. Custody of the memories was never in question.')], foot: [] };
}
export function state(id, S, W, name) {
  if (id === 'name') return name || 'None yet'; if (id === 'apps') { const n = S.clients.filter(c => c.connected).length; return n ? `${n} connected` : 'None'; } if (id === 'rules') return S.skills.length && S.skills.every(s => s.installed) ? 'On loan' : 'Off';
  if (id === 'talks') return (typeof S.saving === 'object' ? S.saving?.on : S.saving) ? 'Kept' : 'Not kept'; if (id === 'bypass') return S.bypass?.on ? 'On' : 'Off'; if (id === 'widgets') { const n = (W || []).filter(w => w.open).length; return n ? `${n} open` : 'None open'; } if (id === 'login') return S.login ? 'On' : 'Off'; return '';
}

/** draws a screen into a two-part page: words, and one flower as a mounted print */
export class Pages {
  constructor(root, env) {
    this.env = env; this.root = root; this.words = h('div.words'); this.cv = h('canvas', { 'aria-hidden': 'true' }); this.frame = h('div.plate', this.cv, h('i.cross')); root.replaceChildren(h('div.page', this.words, this.frame));
    this.art = Specimen.on(this.cv, env.reduced).then(s => this.dead ? (s.destroy(), null) : s).catch(e => { console.warn('specimen:', e.message); this.frame.classList.add('bare'); return null; });
  }
  render(id, head, keep) {
    const s = screen(id, this.env), at = keep ? this.words.querySelector('.scroll')?.scrollTop : 0, had = keep && this.words.contains(document.activeElement) ? [...this.words.querySelectorAll('button,input,summary')].indexOf(document.activeElement) : -1, open = keep && this.words.querySelector('details')?.open;
    const title = h('h1.rows2', { tabindex: '-1' }, s.title.flatMap((x, i) => i ? [' ', x] : [x])); this.words.replaceChildren(h('div.scroll', head, title, h('div.bodycopy', s.body)), h('div.foot', s.foot)); this.id = id;
    if (keep) { this.words.querySelector('.scroll').scrollTop = at; if (open) { const d = this.words.querySelector('details'); if (d) d.open = true; } if (had >= 0) this.words.querySelectorAll('button,input,summary')[had]?.focus(); } else { (this.words.querySelector('[data-first]') || title).focus({ preventScroll: true }); this.art.then(a => { if (!this.dead && this.id === id) a?.show(...(FLOWER[id] || ['gulab'])); }); this.words.classList.remove('in'); void this.words.offsetWidth; this.words.classList.add('in'); }
  }
  destroy() { this.dead = true; this.art.then(a => a?.destroy()); this.root.replaceChildren(); }
}

export function runSetup(root, env, finished) {
  let i = 0; const pages = new Pages(root, env); env.flow = true; root.hidden = false;
  const head = () => h('p.where', i ? h('button.back', { type: 'button', 'aria-label': 'Back', on: { click() { i--; draw(); } } }, icon(I.back, 18)) : null, h('span', `${i + 1} of ${STEPS.length}`));
  const draw = keep => pages.render(STEPS[i], head(), keep); env.next = () => { if (i === STEPS.length - 1) { pages.destroy(); root.hidden = true; finished(); } else { i++; draw(); } }; env.redraw = () => { if (!pages.dead) draw(true); }; draw(); return pages;
}
