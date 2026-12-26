// Claude Code conversations, cleaned and saved into Sessions/. No tool output, no thinking, no secrets.
import fs from 'node:fs';
import path from 'node:path';
import { config, dataDir, home, log, readJson, vaultDir, writeAtomic } from './paths.mjs';
import { ensureVault, link, readNote, safeName, walk, writeNote } from './notes.mjs';

export const claudeDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(home(), '.claude');

const REMINDER = /<(system-reminder|local-command-stdout|command-message|command-name|task-notification)>[\s\S]*?<\/\1>/g;
const KEYS = new RegExp([
  /-----BEGIN [A-Z ]*PRIVATE KEY[A-Z ]*-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY[A-Z ]*-----|$)/,
  /\b(?:sk|pk|rk)[-_][\w-]{16,}/, /\bgh[pousr]_\w{20,}/, /\bgithub_pat_\w{20,}/, /\bglpat-[\w-]{16,}/, /\bnpm_\w{30,}/, /\bhf_\w{20,}/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, /\bAIza[\w-]{30,}/, /\bya29\.[\w-]{20,}/, /\bxox[abeoprs]-[\w-]{10,}/, /\bwhsec_\w{16,}/, /\bfigd_[\w-]{20,}/,
  /\beyJ[\w-]{10,}\.[\w-]{10,}(?:\.[\w-]*)?/,
].map((r) => r.source).join('|'), 'g');
const luhn = (d) => [...d].reverse().reduce((s, c, i) => s + (i % 2 ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][c] : Number(c)), 0) % 10 === 0;
const GONE = '[secret removed]';

/** Cuts out what is plainly a key, password or card number. It catches the obvious ones, not every one. */
export const redact = (s) => String(s).replace(KEYS, GONE)
  .replace(/(\b[a-z][a-z\d+.-]*:\/\/[^\s:/@]*:)[^\s/@]+(?=@)/gi, `$1${GONE}`)
  .replace(/(\bauthorization["']?\s*[:=]\s*["']?(?:bearer|basic|token)\s+|\bbearer\s+(?=[\w.~+/-]*\d))[\w.~+/=-]{8,}/gi, `$1${GONE}`)
  .replace(/((?:(?:pass(?:word|wd|phrase|code)|pwd|api[_ -]?key|cvv|cvc|otp)["']?\s*(?:[:=]|\bis\b)|(?:access[_-]?key|private[_-]?key|secret|token)["']?\s*[:=])\s*)(?:"[^"\n]+"|'[^'\n]+'|\[secret removed\]|[^\s,;"']+)/gi, `$1${GONE}`)
  .replace(/(--?(?:password|passwd|token|api-key|secret)[ =])\S+/gi, `$1${GONE}`)
  .replace(/\b\d(?:[ -]?\d){13,18}\b/g, (m) => (luhn(m.replace(/\D/g, '')) ? '[card number removed]' : m));

const toolLine = (b) => {
  const input = b.input || {};
  const arg = ['file_path', 'path', 'command', 'url', 'query', 'description', 'pattern', 'skill'].map((k) => input[k]).find((v) => typeof v === 'string') || '';
  return `> [${b.name || 'tool'}] ${redact(arg).replace(/\s+/g, ' ').slice(0, 160)}`.trim();
};

export function parseTranscript(file) {
  let title, cwd, start, end;
  const turns = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    if (d.type === 'custom-title') { title = redact(d.customTitle || title || ''); continue; }
    if ((d.type !== 'user' && d.type !== 'assistant') || d.isSidechain || d.isMeta) continue;
    cwd ||= d.cwd; start ||= d.timestamp; end = d.timestamp || end;
    const content = d.message?.content;
    const parts = typeof content === 'string' ? [content] : (content || []).map((b) =>
      b.type === 'text' ? b.text : b.type === 'tool_use' && d.type === 'assistant' ? toolLine(b) : '');
    const text = redact(parts.filter(Boolean).join('\n').replace(REMINDER, '')).trim();
    if (!text) continue;
    if (turns.at(-1)?.role === d.type) turns.at(-1).text += `\n${text}`;
    else turns.push({ role: d.type, at: d.timestamp, text });
  }
  const first = turns.find((t) => t.role === 'user');
  if (!first) return null;
  return { id: path.basename(file, '.jsonl'), title: title || first.text.replace(/\s+/g, ' ').slice(0, 70), cwd, start, end, turns };
}

export function projectFromCwd(cwd) {
  if (!cwd || cwd.includes('scratch-workspaces')) return '';
  const parts = cwd.split(/[\\/]/).filter(Boolean);
  const desk = parts.findIndex((p) => p.toLowerCase() === 'desktop');
  if (desk >= 0 && parts[desk + 1]) return parts[desk + 1];
  return path.resolve(cwd) === home() ? '' : parts.at(-1) || '';
}

/** Saving conversations is its own choice, made in the app. Until then nothing is read. */
export const saving = () => !!config().savingSince;

/** Only Claude Code's own transcripts, whatever path a hook hands over. */
export function isTranscript(file) {
  try {
    const root = fs.realpathSync(path.join(claudeDir(), 'projects')) + path.sep;
    return typeof file === 'string' && file.endsWith('.jsonl') && fs.realpathSync(file).startsWith(root);
  } catch { return false; }
}

export function ingest(file) {
  if (!saving() || !isTranscript(file)) return null;
  const s = parseTranscript(file);
  if (!s) return null;
  ensureVault();
  const day = (s.start || new Date().toISOString()).slice(0, 10);
  const short = s.id.replace(/[^0-9a-z]/gi, '').slice(0, 8);
  const folder = path.join(vaultDir(), 'Sessions');
  const out = path.join(folder, day.slice(0, 7), `${day} ${safeName(s.title, 60)} (${short}).md`);
  for (const old of walk(folder)) if (short && old.endsWith(` (${short}).md`) && old !== out && readNote(old).meta.session_id === s.id) fs.rmSync(old);
  const project = projectFromCwd(s.cwd);
  const body = [`# ${s.title}`, ...s.turns.map((t) => `### ${t.role === 'user' ? 'You' : 'Claude'} · ${(t.at || '').slice(0, 16).replace('T', ' ')}\n${t.text}`)].join('\n\n');
  writeNote(out, { type: 'session', session_id: s.id, title: s.title, project: project ? link(project) : null, started: s.start, ended: s.end }, body);
  return out;
}

/** Catch up on transcripts the hook missed. Only those touched after she switched saving on. */
export function sweep() {
  const since = Date.parse(config().savingSince || '');
  if (!since) return 0;
  const stateFile = path.join(dataDir(), 'cache', 'sweep.json');
  const state = readJson(stateFile, {});
  const root = path.join(claudeDir(), 'projects');
  let n = 0;
  let dirs = [];
  try { dirs = fs.readdirSync(root); } catch { return 0; }
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const file = path.join(root, d, f);
      try {
        const st = fs.statSync(file);
        const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
        if (st.mtimeMs < since || state[file] === stamp) continue;
        if (ingest(file)) n++;
        state[file] = stamp;
      } catch (e) { log(`ingest ${file}: ${e.message}`); }
    }
  }
  writeAtomic(stateFile, JSON.stringify(state));
  return n;
}
