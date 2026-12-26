import { cleanName, cleanPass, cleanPhone, makeLink } from './link.js';
const $ = id => document.getElementById(id); let link = '';
$('f').addEventListener('submit', e => {
  e.preventDefault(); const name = cleanName($('n').value), him = cleanName($('h').value), pass = cleanPass($('p').value), phone = cleanPhone($('w').value);
  $('ne').textContent = name ? '' : 'She has a name. Use it.'; $('pe').textContent = $('p').value.trim() && !pass ? "That isn't a claude.ai link. Copy it again from Claude Code." : ''; $('we').textContent = $('w').value.trim() && !phone ? 'That number looks too short or too long.' : '';
  const bad = !name || $('pe').textContent || $('we').textContent; $('out').hidden = !!bad; if (bad) return;
  link = makeLink(new URL('index.html', location.href.split('#')[0]).href, { name, him, pass, phone }); $('link').textContent = link; $('try').href = link; $('out').scrollIntoView({ block: 'nearest' });
});
$('cp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); $('cp').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('link')); $('cp').textContent = 'Now press copy'; } setTimeout(() => $('cp').textContent = 'Copy', 1800); });
