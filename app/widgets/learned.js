// learned.js: a receipt for the week. As long as the week was, and slightly crumpled from the pocket.
import { start, box, w, $, el, recent, kind, ago, hash, extras, openApp } from './lib/yaad.js';
import { BLACK, outline, relief, rng, stage, straight, trace, zigzag } from './lib/print.js';

const SPAN = { 7: 'this week', 14: 'two weeks', 30: 'this month' };
const tidy = s => String(s || '').replace(/\s+/g, ' ').trim();
function draw() {
  const { w: W, h: H } = box(), all = recent(+w.settings.days || 7), n = all.length, small = w.size === 's', list = $('ul'), slip = $('#slip'), span = SPAN[w.settings.days] || SPAN[7];
  const [a, b] = $('#sub').children; a.textContent = span; b.textContent = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
  $('#count').textContent = n > 99 ? '99+' : n; $('#sum').lastElementChild.textContent = n === 1 ? '1 thing' : `${n} things`; $('#sum').hidden = !n; $('#bars').hidden = !n;
  const h1 = $('h1'); h1.style.fontSize = ''; if (!small) { const f = parseFloat(getComputedStyle(h1).fontSize), rg = document.createRange(); rg.selectNodeContents(h1); h1.style.fontSize = f * (W - 41) / rg.getBoundingClientRect().width + 'px'; }
  slip.style.setProperty('--sh', H + 'px'); list.replaceChildren(); let shown = 0;
  if (!n) list.append(el('li', '', '')), list.firstChild.id = 'none', list.firstChild.textContent = w.data.memories.length ? 'Nothing. Either you rested, which is allowed, or you formed opinions and kept them from me.' : 'Nothing yet. Tell Claude something you like and it will turn up here, itemised.';
  else for (const m of all.slice(0, 40)) {
    const li = el('li'), q = el('button'), title = tidy(m.title || m.text); q.type = 'button'; q.title = tidy(m.text).slice(0, 600); const t = el('b', '', title); t.dir = 'auto'; q.append(t, el('i', '', ago(m)), el('small', '', kind(m.type))); q.addEventListener('click', openApp); li.append(q); list.append(li);
    if (list.scrollHeight > list.clientHeight + 1) { li.remove(); break; } shown++;
  }
  const more = $('#more'), first = tidy(all[0]?.title || all[0]?.text); more.dir = small && n ? 'auto' : 'ltr';
  more.textContent = small ? (n ? first : 'Nothing learned. Say something interesting.') : n > shown ? `${n - shown} more in the app. No refunds, it has already learned them.` : n ? 'No refunds. It has already learned it.' : '';
  // a short week gets a short receipt
  // the last line grew after the list was filled, so make sure nothing is cut through the middle
  const said = () => n > shown ? `${n - shown} more in the app. No refunds, it has already learned them.` : more.textContent;
  while (!small && shown > 1 && list.scrollHeight > list.clientHeight + 1) { list.lastElementChild.remove(); shown--; more.textContent = said(); }
  let h = H; if (!small) { const used = [...list.children].reduce((s, c) => s + c.offsetHeight, 0), spare = list.clientHeight - used; h = Math.max(W * .8, H - Math.max(0, spare - 2)); slip.style.setProperty('--sh', h + 'px'); }
  const g = stage($('.paper'), W, h), r = rng(hash('slip' + n)); trace(g, outline(1, 1, W - 2, h - 2, [(p, q) => zigzag(p, q, 6), straight, (p, q) => zigzag(p, q, 6), straight])); g.fillStyle = '#ECE9E0'; g.fill(); g.globalCompositeOperation = 'source-atop';
  g.drawImage(relief(W, h, 11 + w.size.charCodeAt(0), { folds: small ? 9 : 15, amp: .34, tooth: .07, reach: 34, full: .3 }), 0, 0, W, h);
  if (n && !small) { const c = $('#bars'), bw = c.clientWidth, x = stage(c, bw, 26); x.fillStyle = BLACK; for (let i = 0; i < bw;) { const t = 1 + (r() * 3 | 0); if (r() < .56) x.fillRect(i, 0, t, 26); i += t; } }
}
extras.push({ id: 'home', label: 'Open Yaad', run: openApp });
start(draw);
