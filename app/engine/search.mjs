// BM25 over titles, tags and text, with light stemming, typo tolerance, design synonyms and recency.
// Each chunk is scored on its own, so an embedding score can later be added next to `score` in search().
import fs from 'node:fs';
import path from 'node:path';
import { readNote, relPath, unlink, walk, sha, typeOf, safeName } from './notes.mjs';
import { log, vaultDir } from './paths.mjs';

const STOP = new Set('a an and are as at be but by do for from has have i in is it its me my of on or our she so that the their them then there these they this to was we were what when which who with you your how'.split(' '));
const SYNONYMS = [
  'color colour palette hue shade swatch', 'font typeface typography lettering type', 'logo wordmark identity branding brand mark',
  'layout composition grid spacing whitespace margin', 'motion animation transition animate', 'photo photography image picture shot',
  'inspo inspiration reference moodboard board pin', 'poster flyer print', 'dislike hate avoid never cringe', 'like love prefer favourite favorite enjoy',
  'minimal simple clean restraint quiet', 'bold loud contrast punchy', 'illustration drawing sketch artwork', 'website web site landing page',
  'packaging label box', 'client project brief', 'critique feedback review',
];

export function stem(w) {
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 4 && w.endsWith('ly')) w = w.slice(0, -2);
  if (w.length > 3 && w.at(-1) === w.at(-2) && !/[aeiouls]/.test(w.at(-1))) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

export const words = (s) => String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) || [];
export const tokens = (s) => words(s).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);

const synonyms = new Map();
for (const group of SYNONYMS) {
  const set = group.split(' ').map(stem);
  for (const w of set) synonyms.set(w, new Set([...(synonyms.get(w) || []), ...set]));
}

/** True when a and b differ by at most `max` single letter edits (swaps count as one). */
export function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev2 = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row[j] = d;
    }
    if (Math.min(...row) > max) return false;
    [prev2, prev] = [prev, row];
  }
  return prev[b.length] <= max;
}

function chunks(text, size = 1400) {
  const out = [];
  let cur = '';
  for (let part of text.split(/(?=^### )/m)) {
    while (part.length > size * 1.5) {
      if (cur) out.push(cur), (cur = '');
      out.push(part.slice(0, size));
      part = part.slice(size);
    }
    if (cur && cur.length + part.length > size) out.push(cur), (cur = '');
    cur += part;
  }
  out.push(cur);
  return out.map((c) => c.trim()).filter(Boolean);
}

const WEIGHT = { memory: 1.35, profile: 1.3, project: 1.25, note: 1.2, inbox: 1.2, pin: 1, session: 0.85 };

function classify(rel, meta, body) {
  const top = rel.split('/')[0];
  const stemName = path.posix.basename(rel, '.md');
  const project = unlink(meta.project) || '';
  if (rel === 'Profile.md') return { kind: 'profile', title: 'Profile' };
  if (top === 'Projects') return { kind: 'project', title: stemName, project: stemName };
  if (top === 'Memory') {
    return { kind: 'memory', id: String(meta.id || `n${sha(rel).slice(0, 10)}`), title: String(meta.title || stemName), project, type: typeOf(meta.type) };
  }
  if (top === 'Boards') {
    if (meta.type !== 'pin') return null;
    return { kind: 'pin', id: String(meta.id), title: String(meta.title || stemName), project: '',
      body: [meta.title, meta.board, meta.url, meta.note, meta.description, body].filter(Boolean).join('\n') };
  }
  if (top === 'Sessions') return { kind: 'session', title: String(meta.title || stemName), project };
  return { kind: top === 'Inbox' ? 'inbox' : 'note', title: stemName, project };
}

const cache = new Map();
function load(file) {
  const st = fs.statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit.doc;
  const { meta, body } = readNote(file);
  const rel = relPath(file);
  let doc = classify(rel, meta, body);
  if (doc) {
    const date = String(meta.updated || meta.started || meta.created || meta.saved || '').slice(0, 10) || new Date(st.mtimeMs).toISOString().slice(0, 10);
    const head = tokens(`${doc.title} ${[].concat(meta.tags || []).join(' ')} ${doc.project || ''}`);
    const text = (doc.body ?? body).trim() || doc.title;
    doc = { project: '', ...doc, id: doc.id || rel, path: rel, date, done: meta.status === 'done', head,
      chunks: (doc.kind === 'session' ? chunks(text) : [text]).map((c) => {
        const tf = new Map();
        const list = tokens(c);
        for (const t of list) tf.set(t, (tf.get(t) || 0) + 1);
        for (const t of head) tf.set(t, (tf.get(t) || 0) + 2.5);
        return { text: c, tf, len: list.length + head.length };
      }) };
  }
  cache.set(file, { mtime: st.mtimeMs, size: st.size, doc });
  return doc;
}

function documents() {
  const docs = [];
  for (const f of walk(vaultDir(), ['_Retired', '_Removed', '_media'])) {
    try { const d = load(f); if (d) docs.push(d); } catch (e) { log(`index ${f}: ${e.message}`); }
  }
  return docs;
}

export function search(query, { k = 8, project, kind, since } = {}) {
  const terms = [...new Set(tokens(query))];
  const docs = documents();
  if (!terms.length || !docs.length) return [];
  const df = new Map();
  let total = 0, count = 0;
  for (const d of docs) for (const c of d.chunks) {
    count++; total += c.len;
    for (const t of c.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  // Each query word becomes a few index words with a weight: itself, its synonyms, and close spellings.
  const groups = terms.map((t) => {
    const g = new Map([[t, 1]]);
    for (const s of synonyms.get(t) || []) if (s !== t) g.set(s, 0.45);
    if (!df.has(t) && t.length >= 4) {
      const max = t.length >= 8 ? 2 : 1;
      for (const v of df.keys()) if (v[0] === t[0] && near(t, v, max)) g.set(v, 0.7);
      if (g.size === 1) for (const v of df.keys()) if (v.startsWith(t)) g.set(v, 0.6);
    }
    return g;
  });
  const avg = total / count || 1;
  const slug = (s) => words(s).join('-');
  const out = [];
  for (const d of docs) {
    if (kind && d.kind !== kind) continue;
    if (since && d.date < since) continue;
    if (project && d.project && !slug(d.project).includes(slug(project))) continue;
    const age = (Date.now() - Date.parse(d.date)) / 864e5;
    const boost = (WEIGHT[d.kind] || 1) * (age < 30 ? 1 : age < 180 ? 0.9 : 0.8) * (d.done ? 0.6 : 1);
    const hits = [];
    for (const c of d.chunks) {
      let score = 0, matched = 0;
      for (const g of groups) {
        let best = 0;
        for (const [term, w] of g) {
          const tf = c.tf.get(term);
          if (!tf) continue;
          const idf = Math.log(1 + (count - df.get(term) + 0.5) / (df.get(term) + 0.5));
          best = Math.max(best, w * idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * c.len / avg)));
        }
        if (best) matched++, (score += best);
      }
      if (score) hits.push({ score: score * boost * (0.5 + 0.5 * matched / groups.length), text: c.text });
    }
    hits.sort((a, b) => b.score - a.score);
    for (const h of hits.slice(0, 2)) {
      out.push({ id: d.id, kind: d.kind, title: d.title, project: d.project, date: d.date, path: d.path,
        score: Math.round(h.score * 100) / 100, text: h.text.slice(0, 1200) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.min(k, 40)));
}

export function projectFile(name) {
  const files = walk(path.join(vaultDir(), 'Projects'));
  const key = (s) => words(s).join(' ');
  return files.find((f) => key(path.basename(f, '.md')) === key(name)) ||
    files.find((f) => key(path.basename(f, '.md')).includes(key(name))) || path.join(vaultDir(), 'Projects', `${safeName(name, 120)}.md`);
}
