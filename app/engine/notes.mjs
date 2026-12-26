// The vault: plain Markdown notes with a small frontmatter block. These files are the source of truth.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config, log, resource, vaultDir, writeAtomic } from './paths.mjs';

export const TYPES = {
  'how-i-work': 'How I Work', like: 'Likes', dislike: 'Dislikes', idea: 'Ideas', history: 'History',
  decision: 'Decisions', lesson: 'Lessons', person: 'People', fact: 'Facts', reference: 'References',
};
const ALIASES = { preference: 'how-i-work', workstyle: 'how-i-work', rule: 'how-i-work', correction: 'how-i-work', event: 'history', milestone: 'history' };
export const typeOf = (t) => (TYPES[ALIASES[t] || t] ? ALIASES[t] || t : 'fact');

export const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
export const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
export const relPath = (p) => path.relative(vaultDir(), p).split(path.sep).join('/');
export const link = (name) => `[[${safeName(name, 120)}]]`;
export const unlink = (s) => String(s ?? '').trim().replace(/^\[\[([^\]|]*)(\|.*)?\]\]$/, '$1');

/** A file name that is valid on both systems and makes a clean Obsidian link. */
export function safeName(s, n = 70) {
  let out = String(s ?? '').replace(/[\\/:*?"<>|#^[\]\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');
  out = out.slice(0, n).replace(/[ .]+$/, '') || 'Untitled';
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(out) ? `${out} note` : out;
}

// ---- frontmatter: the small slice of YAML that notes use (scalars, inline lists, block lists)
function scalar(v) {
  v = v.trim();
  if (v === '' || v === '~' || v === 'null') return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v[0] === '"') { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  if (v[0] === "'") return v.slice(1, -1).replaceAll("''", "'");
  return v;
}

function inlineList(v) {
  return (v.slice(1, -1).match(/"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|\[\[[^\]]*\]\]|[^,]+/g) || []).map(scalar).filter((x) => x !== null);
}

export function parseNote(text) {
  const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && key) { (Array.isArray(meta[key]) ? meta[key] : (meta[key] = [])).push(scalar(item[1])); continue; }
    const kv = /^([\w-]+):(.*)$/.exec(line);
    if (!kv || kv[1] === '__proto__') continue;
    key = kv[1];
    const v = kv[2].trim();
    meta[key] = v.startsWith('[') && v.endsWith(']') && !v.startsWith('[[') ? inlineList(v) : scalar(v);
  }
  return { meta, body: m[2] };
}

const plain = (s) => /^[A-Za-z][\w .\/()-]*$/.test(s) && !/^(true|false|null|yes|no|on|off)$/i.test(s) && !s.endsWith(' ');
const yaml = (v) => (typeof v === 'string' ? (plain(v) ? v : JSON.stringify(v)) : String(v));

export function formatNote(meta, body) {
  const lines = Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.map(yaml).join(', ')}]` : yaml(v)}`);
  return `---\n${lines.join('\n')}\n---\n${String(body).trim()}\n`;
}

const cache = new Map();
export function readNote(file) {
  const st = fs.statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit;
  const note = { ...parseNote(fs.readFileSync(file, 'utf8')), mtime: st.mtimeMs, size: st.size };
  cache.set(file, note);
  return note;
}
export function writeNote(file, meta, body) {
  writeAtomic(file, formatNote(meta, body));
  cache.delete(file);
}

/** Every .md file under a vault folder, skipping hidden folders and the ones named in `skip`. */
export function walk(dir, skip = [], out = []) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    // Links are skipped: a note is only ever a real file inside the vault.
    if (e.name.startsWith('.') || e.isSymbolicLink() || skip.includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, skip, out);
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

// ---- layout
const profileText = (name) => `# ${name || 'You'}\n\nName: ${name || ''}\n\nThis page is read at the start of every chat. Write who you are, what you make and how you like to be helped, or let your assistant fill it in as it learns.\n`;

export function ensureVault() {
  const root = vaultDir();
  for (const d of ['Projects', 'Sessions', 'Inbox', 'Boards/_media', 'Memory/_Retired', ...Object.values(TYPES).map((t) => `Memory/${t}`)]) {
    fs.mkdirSync(path.join(root, d), { recursive: true });
  }
  const profile = path.join(root, 'Profile.md');
  if (!fs.existsSync(profile)) writeAtomic(profile, profileText(config().name));
  seed();
  return root;
}

export function setProfileName(oldName, name) {
  const profile = path.join(vaultDir(), 'Profile.md');
  ensureVault();
  if (fs.readFileSync(profile, 'utf8') === profileText(oldName)) writeAtomic(profile, profileText(name));
}

/** Starter memories from kit/seed, copied once per vault and never over anything of hers. */
function seed() {
  const marker = path.join(vaultDir(), '.seeded');
  const dir = path.join(resource('kit'), 'seed');
  if (fs.existsSync(marker) || !fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    try {
      const { meta, body } = parseNote(fs.readFileSync(path.join(dir, f), 'utf8'));
      const type = typeOf(meta.type);
      const dest = path.join(vaultDir(), 'Memory', TYPES[type], `${safeName(meta.title || f.slice(0, -3))}.md`);
      if (!fs.existsSync(dest)) writeNote(dest, { id: `s-${f.slice(0, -3)}`, created: now(), updated: now(), by: 'husband', ...meta, type }, body);
    } catch (e) { log(`seed ${f}: ${e.message}`); }
  }
  fs.writeFileSync(marker, now());
}

// ---- memories, one note each
function toMemory(file) {
  const { meta, body, mtime } = readNote(file);
  const folder = path.basename(path.dirname(file));
  const type = typeOf(meta.type || Object.keys(TYPES).find((k) => TYPES[k] === folder));
  const stamp = new Date(mtime).toISOString().replace(/\.\d+Z$/, 'Z');
  return {
    id: String(meta.id || `n${sha(relPath(file)).slice(0, 10)}`),
    title: String(meta.title || path.basename(file, '.md')),
    text: body.trim(), type, project: unlink(meta.project) === 'General' ? '' : unlink(meta.project),
    tags: [].concat(meta.tags || []).map(String),
    created: String(meta.created || stamp), updated: String(meta.updated || meta.created || stamp),
    by: String(meta.by || 'you'), file,
  };
}

export function memories() {
  const out = [];
  for (const f of walk(path.join(vaultDir(), 'Memory'), ['_Retired'])) {
    try { out.push(toMemory(f)); } catch (e) { log(`read ${f}: ${e.message}`); }
  }
  return out;
}

const findMemory = (id) => memories().find((m) => m.id === id);
export const publicMemory = ({ file, ...m }) => m;

function freeName(dir, title, id) {
  const p = path.join(dir, `${title}.md`);
  return fs.existsSync(p) ? path.join(dir, `${title} (${id.slice(-6)}).md`) : p;
}

export function addMemory({ text, type = 'fact', title, project, tags = [], source, supersedes, by = 'agent' }) {
  text = String(text || '').trim();
  if (!text) throw new Error('A memory needs some text.');
  if (text.length > 20000) throw new Error('That is too long for one memory. Split it up.');
  ensureVault();
  type = typeOf(type);
  const id = `m${now().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(3).toString('hex')}`;
  const name = safeName(title || text.split(/\s+/).slice(0, 9).join(' '));
  const file = freeName(path.join(vaultDir(), 'Memory', TYPES[type]), name, id);
  writeNote(file, { id, type, project: project ? link(project) : null, tags: tags.length ? tags : null,
    created: now(), updated: now(), by, source, supersedes }, text);
  if (supersedes) retireMemory(supersedes, `replaced by ${id}`);
  return publicMemory(toMemory(file));
}

export function updateMemory(id, { text, project, tags } = {}) {
  const m = findMemory(id);
  if (!m) return null;
  const { meta, body } = readNote(m.file);
  const next = { ...meta, id, updated: now() };
  if (project !== undefined) next.project = project ? link(project) : null;
  if (tags !== undefined) next.tags = tags;
  if (text?.length > 20000) throw new Error('That is too long for one memory. Split it up.');
  writeNote(m.file, next, text?.trim() || body);
  return publicMemory(toMemory(m.file));
}

/** Retired, never deleted: the note moves to Memory/_Retired. */
export function retireMemory(id, reason = '') {
  const m = findMemory(id);
  if (!m) return false;
  const { meta, body } = readNote(m.file);
  const dest = freeName(path.join(vaultDir(), 'Memory', '_Retired'), path.basename(m.file, '.md'), id);
  writeNote(dest, { ...meta, id, status: 'retired', retired: now(), retired_reason: reason }, body);
  fs.rmSync(m.file);
  return true;
}
