// link.js: the private link. everything after the # stays in the browser and is never sent to a server.
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
export const cleanPhone = s => { const d = String(s ?? '').replace(/\D/g, '').replace(/^00/, ''); return d.length >= 8 && d.length <= 15 ? d : ''; };
export function cleanPass(s) { try { const u = new URL(String(s ?? '').trim()); return u.protocol === 'https:' && ['claude.ai', 'claude.com', 'www.claude.ai', 'www.claude.com'].includes(u.hostname) && !u.username && !u.password && !u.port && u.href.length < 600 ? u.href : ''; } catch { return ''; } }
export function makeLink(base, { name, him, pass, phone }) {
  const o = {}; if (name) o.n = name; if (him) o.h = him; if (pass) o.p = pass; if (phone) o.w = phone; let b = ''; for (const c of new TextEncoder().encode(JSON.stringify(o))) b += String.fromCharCode(c);
  return base + '#k=' + btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function readLink(hash) {
  const none = { name: '', him: '', pass: '', phone: '' }, m = /^#k=([\w-]{1,4000})$/.exec(hash || ''); if (!m) return none;
  try { const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); return { name: cleanName(o.n), him: cleanName(o.h), pass: cleanPass(o.p), phone: cleanPhone(o.w) }; } catch { return none; }
}
