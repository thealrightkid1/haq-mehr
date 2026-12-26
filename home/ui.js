// ui.js: small pieces the panels are made of.
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = {}; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v)) el.addEventListener(e, f);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k === 'text') el.textContent = v;
    else if (k in el && !['list', 'type', 'role'].includes(k) && typeof v !== 'string') el[k] = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(x => x != null && x !== false));
  return el;
}
export const btn = (label, fn, cls = '', props = {}) => h('button' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', on: { click: fn }, ...props }, label);

const NS = 'http://www.w3.org/2000/svg';
export function icon(d, size = 20) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'i'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s; }
export const I = {
  plus: 'M10 4.2v11.6M4.2 10h11.6', search: 'M8.9 14.6a5.7 5.7 0 1 0 0-11.4 5.7 5.7 0 0 0 0 11.4ZM13.1 13.1l3.7 3.7', back: 'M11.8 4.8 6.6 10l5.2 5.2', go: 'M8.2 4.8 13.4 10l-5.2 5.2', close: 'M5.4 5.4l9.2 9.2M14.6 5.4l-9.2 9.2',
  play: 'M7 4.9v10.2l8.2-5.1Z', pause: 'M7.2 5v10M12.8 5v10', check: 'M4.8 10.6l3.4 3.4 7-8', drop: 'M12.6 4.2l3.2 3.2M11 5.8l3.2 3.2-7 7-3.6.4.4-3.6Z', link: 'M8.4 11.6l3.2-3.2M9.6 6.4l1.5-1.5a2.8 2.8 0 0 1 4 4l-1.5 1.5M10.4 13.6l-1.5 1.5a2.8 2.8 0 0 1-4-4l1.5-1.5',
};

let uid = 0;
/** label on the left, switch on the right */
export function toggle(label, on, fn, { note, disabled, dot } = {}) {
  const id = 'sw' + (++uid);
  const b = h('button.row.toggle', { type: 'button', role: 'switch', 'aria-checked': String(!!on), 'aria-describedby': note ? id : null, disabled: !!disabled, on: { click() { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v, b); } } },
    h('span.lab', dot ? h('i.dot', { style: { '--c': dot } }) : null, h('span', label, note ? h('small', { id }, note) : null)), h('i.switch'));
  b.set = v => b.setAttribute('aria-checked', String(!!v));
  return b;
}
/** one of a few */
export function segment(label, values, cur, fn) {
  const box = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  const set = (v, say) => { [...box.children].forEach(b => { const on = b.dataset.v === String(v); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; if (on && say) b.focus(); }); };
  values.forEach(([v, t]) => box.append(h('button', { type: 'button', role: 'radio', 'data-v': String(v), on: { click() { set(v); fn(v); } } }, t)));
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = values.findIndex(([v]) => String(v) === box.querySelector('[aria-checked=true]')?.dataset.v), n = values[(i + d + values.length) % values.length][0]; set(n, true); fn(n); });
  set(cur); if (!box.querySelector('[aria-checked=true]')) box.firstChild.tabIndex = 0;
  return h('div.field', label ? h('span.lab', label) : null, box);
}
export function select(label, values, cur, fn) {
  const s = h('select', { 'aria-label': label, on: { change: () => fn(s.value) } }, values.map(([v, t]) => { const o = new Option(t, v); o.selected = String(v) === String(cur); return o; }));
  return h('label.field.line', h('span.lab', label), s);
}
export function range(label, { min = 0, max = 1, step = .01, value, show }, fn) {
  const out = h('output', show ? show(value) : ''), fill = () => r.style.setProperty('--f', ((r.value - min) / (max - min || 1) * 100) + '%');
  const r = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label, on: { input() { fill(); if (show) out.textContent = show(+r.value); fn(+r.value); } } });
  r.value = value; fill();
  const el = h('label.field', h('span.lab', h('span', label), show ? out : null), r); el.input = r; el.set = v => { r.value = v; fill(); if (show) out.textContent = show(+r.value); };
  return el;
}

const DAY = 86400000;
export const longDate = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
export function ago(d) {
  const n = Math.floor((Date.now() - new Date(d)) / DAY);
  if (n < 1) return 'today'; if (n < 2) return 'yesterday'; if (n < 14) return `${n} days ago`; if (n < 60) return `${Math.round(n / 7)} weeks ago`;
  if (n < 550) return `${Math.round(n / 30.4)} months ago`; return `${Math.round(n / 365)} years ago`;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function hash(s) { let v = 2166136261; for (const c of String(s)) { v ^= c.codePointAt(0); v = Math.imul(v, 16777619); } return v >>> 0; }

/** what kind of memory does this sound like */
export function guessType(t) {
  const s = ' ' + t.trim().toLowerCase().replace(/[’]/g, "'") + ' ';
  const has = (...r) => r.some(x => x.test(s));
  if (has(/^ https?:\/\//)) return 'reference';
  if (has(/\b(hate|dislike|can't stand|cannot stand|ugly|sick of|allergic to|annoy|never want|don't like|do not like|tired of|gives me the ick)\b/)) return 'dislike';
  if (has(/\b(learned|learnt|turns out|next time|mistake|lesson|should have|never again|note to self)\b/)) return 'lesson';
  if (has(/\b(decided|we're going with|we are going with|going with|from now on|no more|we agreed|final answer|settled on|we chose|i chose)\b/)) return 'decision';
  if (has(/\b(what if|idea|imagine|could be|would be fun|someday|one day|wish i|i want to make|maybe a)\b/)) return 'idea';
  if (has(/\b(love|like|likes|favourite|favorite|obsessed|adore|beautiful|gorgeous|prefer)\b/)) return 'like';
  if (has(/\b(used to|years ago|back in|when i was|last year|i grew up|started out|in (19|20)\d\d|my first)\b/)) return 'history';
  if (has(/\bi (always|usually|never|start|work|keep|send|draw|design|sketch|check|write|do)\b/, /\bbefore i\b/, /\bmy process\b/)) return 'how-i-work';
  if (has(/\b(is my|my (friend|client|sister|brother|mother|father|mum|mom|dad|cousin|boss|husband|neighbour|neighbor|developer|printer)|works at|runs the|her name|his name|their name)\b/)) return 'person';
  if (has(/\b(reference|look at|see the|book by|poster by|inspired by|the way .* did)\b/)) return 'reference';
  return 'fact';
}
export const looksLikeLink = s => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(s) || /^\s*[\w-]+(\.[\w-]+)*\.(com|na|it|net|org|co|io|design|studio|art)\/\S+\s*$/i.test(s);
export const asLink = s => /^https?:/i.test(s.trim()) ? s.trim() : 'https://' + s.trim();
