// Adds and removes Yaad in Claude Code, the Claude desktop app and Codex, the design rules and skills,
// and the permissions switch. Every file is backed up first, and undoing puts the original bytes back
// when nothing else in the file has changed.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { appDir, config, dataDir, home, readJson, resource, saveConfig, writeAtomic } from './engine/paths.mjs';
import { parseNote, sha } from './engine/notes.mjs';
import { claudeDir } from './engine/sessions.mjs';

const ID = 'yaad';
const win = process.platform === 'win32';
const claudeJson = () => (process.env.CLAUDE_CONFIG_DIR ? path.join(claudeDir(), '.claude.json') : path.join(home(), '.claude.json'));
const settingsFile = () => path.join(claudeDir(), 'settings.json');
const codexDir = () => process.env.CODEX_HOME || path.join(home(), '.codex');
const codexFile = () => path.join(codexDir(), 'config.toml');
const hookCmd = () => path.join(dataDir(), 'hook.cmd');

export function desktopFile() {
  let dir;
  if (win) {
    const local = process.env.LOCALAPPDATA || path.join(home(), 'AppData', 'Local');
    // The Microsoft Store build keeps its settings inside its package folder.
    let store;
    try { store = fs.readdirSync(path.join(local, 'Packages')).find((d) => /^Claude_/i.test(d)); } catch { /* none */ }
    dir = store ? path.join(local, 'Packages', store, 'LocalCache', 'Roaming', 'Claude')
      : path.join(process.env.APPDATA || path.join(home(), 'AppData', 'Roaming'), 'Claude');
  } else if (process.platform === 'darwin') dir = path.join(home(), 'Library', 'Application Support', 'Claude');
  else dir = path.join(process.env.XDG_CONFIG_HOME || path.join(home(), '.config'), 'Claude');
  return path.join(dir, 'claude_desktop_config.json');
}

export function server() {
  const env = { ELECTRON_RUN_AS_NODE: '1' };
  for (const k of ['YAAD_HOME', 'YAAD_VAULT']) if (process.env[k]) env[k] = process.env[k];
  return { command: process.execPath, args: [path.join(appDir(), 'mcp.mjs')], env };
}

// ---- careful file editing
const manifestFile = () => path.join(dataDir(), 'manifest.json');
const manifest = () => ({ files: {}, ...readJson(manifestFile(), {}) });
const saveManifest = (m) => writeAtomic(manifestFile(), JSON.stringify(m, null, 2));
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

function parseJson(file, text) {
  const clean = (text ?? '').replace(/^\uFEFF/, '').trim();
  if (!clean) return {};
  try {
    const value = JSON.parse(clean);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* reported below */ }
  throw new Error(`${file} is not valid JSON, so nothing was changed. Fix or move that file and try again.`);
}

function backup(file, text) {
  const dir = path.join(dataDir(), 'backups', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${sha(file).slice(0, 6)}-${path.basename(file)}`);
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, text); // the earliest copy in a millisecond wins
  return dest;
}

/** Add or remove one feature of ours in a file. `change(text, original)` returns the new text. */
function edit(file, feature, on, change, same) {
  const m = manifest();
  const entry = m.files[file] || { features: [] };
  const current = read(file);
  if (!on && (current === null || !entry.features.includes(feature))) {
    if (current === null && m.files[file]) { delete m.files[file]; saveManifest(m); return; }
    if (!entry.features.length) return;
  }
  if (on && !entry.features.length) {
    entry.existed = current !== null;
    entry.original = current === null ? null : backup(file, current);
  }
  const original = entry.original ? read(entry.original) : null;
  let next = change(current ?? '', original);
  entry.features = entry.features.filter((f) => f !== feature);
  if (on) entry.features.push(feature);
  if (!entry.features.length) {
    delete m.files[file];
    if (!entry.existed && same(next, '')) next = null;
    else if (entry.existed && original !== null && same(next, original)) next = original;
  } else m.files[file] = entry;
  if (next !== current) {
    if (current !== null) backup(file, current);
    if (next === null) fs.rmSync(file, { force: true });
    else writeAtomic(file, next);
  }
  saveManifest(m);
}

const sameText = (a, b) => (a ?? '').replace(/\r/g, '').trim() === (b ?? '').replace(/\r/g, '').trim();
function editJson(file, feature, on, mutate) {
  edit(file, feature, on, (text, original) => {
    const data = parseJson(file, text);
    const before = structuredClone(data);
    mutate(data);
    if (!on) prune(data, original === null ? {} : parseJson(file, original));
    if (isDeepStrictEqual(data, before)) return text;
    const indent = /\n([ \t]+)"/.exec(text)?.[1] || 2;
    return `${JSON.stringify(data, null, indent)}${!text || text.endsWith('\n') ? '\n' : ''}`;
  }, (a, b) => isDeepStrictEqual(parseJson(file, a), parseJson(file, b)));
}

/** Drop containers we left empty, unless they were there before. */
function prune(data, original) {
  for (const [k, v] of Object.entries(data)) {
    if (!v || typeof v !== 'object') continue;
    if (!Array.isArray(v)) prune(v, original?.[k] || {});
    if (!Object.keys(v).length && original?.[k] === undefined) delete data[k];
  }
}

// ---- Claude Code and Claude desktop
function findClaude() {
  const dirs = [...(process.env.PATH || '').split(path.delimiter), path.join(home(), '.local', 'bin'), path.join(home(), '.claude', 'local'),
    ...(win ? [] : ['/opt/homebrew/bin', '/usr/local/bin'])];
  return dirs.filter(Boolean).map((d) => path.join(d, win ? 'claude.exe' : 'claude')).find((p) => fs.existsSync(p));
}

function addWithCli() {
  const claude = findClaude();
  if (!claude) return;
  const s = server();
  const run = (args) => execFileSync(claude, args, { stdio: 'ignore', timeout: 30000, windowsHide: true });
  try {
    try { run(['mcp', 'remove', '--scope', 'user', ID]); } catch { /* was not there */ }
    const env = Object.entries(s.env).flatMap(([k, v]) => ['--env', `${k}=${v}`]);
    run(['mcp', 'add', ...env, '--scope', 'user', '--transport', 'stdio', ID, '--', s.command, ...s.args]);
  } catch { /* the entry is written by hand below */ }
}

function mcpEntry(file, on, extra = {}) {
  editJson(file, 'mcp', on, (data) => {
    if (!on) { delete data.mcpServers?.[ID]; return; }
    data.mcpServers = { ...data.mcpServers, [ID]: { ...extra, ...server() } };
  });
}

function hookEntry() {
  if (!win) return { type: 'command', command: '/usr/bin/env', args: ['YAAD_HOOK=1', 'ELECTRON_RUN_AS_NODE=1', process.execPath, path.join(appDir(), 'hook.mjs')], timeout: 15 };
  // Hooks cannot set environment variables, so on Windows a short script sets the one Electron needs.
  const q = (p) => `"${p.startsWith(home() + path.sep) ? `%USERPROFILE%${p.slice(home().length).replaceAll('%', '%%')}` : p.replaceAll('%', '%%')}"`;
  const lines = ['@echo off', 'chcp 65001 >nul', 'set "ELECTRON_RUN_AS_NODE=1"', `${q(process.execPath)} ${q(path.join(appDir(), 'hook.mjs'))}`];
  writeAtomic(hookCmd(), `${lines.join('\r\n')}\r\n`);
  return { type: 'command', command: 'cmd.exe', args: ['/d', '/c', hookCmd()], timeout: 15 };
}
const isOurHook = (h) => Array.isArray(h?.args) && (h.args.includes('YAAD_HOOK=1') || h.args.includes(hookCmd()));

function codeSettings(on) {
  const rule = `mcp__${ID}`;
  const had = !!parseJson(settingsFile(), read(settingsFile())).permissions?.allow?.includes(rule);
  const ours = on ? !!manifest().allowAdded || !had : !!manifest().allowAdded;
  const entry = on ? hookEntry() : null;
  editJson(settingsFile(), 'code', on, (s) => {
    s.hooks ||= {};
    for (const event of ['Stop', 'SessionEnd']) {
      const groups = (s.hooks[event] || []).map((g) => (g.hooks ? { ...g, hooks: g.hooks.filter((h) => !isOurHook(h)) } : g))
        .filter((g) => !g.hooks || g.hooks.length);
      if (on) groups.push({ hooks: [entry] });
      if (groups.length || s.hooks[event]) s.hooks[event] = groups;
    }
    s.permissions ||= {};
    if (on && !had) s.permissions.allow = [...(s.permissions.allow || []), rule];
    if (!on && ours && s.permissions.allow) s.permissions.allow = s.permissions.allow.filter((r) => r !== rule);
  });
  saveManifest({ ...manifest(), allowAdded: on && ours });
}

// ---- Codex: edit only our own tables in config.toml
function tomlSections(text) {
  const sections = [{ header: null, lines: [] }];
  let depth = 0, quote = null;
  for (const line of text.split(/(?<=\n)/)) {
    const head = !depth && !quote && /^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*(#.*)?\r?\n?$/.exec(line);
    if (head) { sections.push({ header: head[1].replace(/["'\s]/g, ''), lines: [line] }); continue; }
    sections.at(-1).lines.push(line);
    for (let i = 0; i < line.length; i++) {
      if (quote) {
        if (line[i] === '\\' && quote[0] === '"') i++;
        else if (line.startsWith(quote, i)) { i += quote.length - 1; quote = null; }
      } else if (line[i] === '#') break;
      else if (line[i] === '"' || line[i] === "'") { quote = line.startsWith(line[i].repeat(3), i) ? line[i].repeat(3) : line[i]; i += quote.length - 1; }
      else if (line[i] === '[' || line[i] === '{') depth++;
      else if (line[i] === ']' || line[i] === '}') depth--;
    }
    if (quote?.length === 1) quote = null;
  }
  return sections;
}
const ourTable = (h) => h === `mcp_servers.${ID}` || !!h?.startsWith(`mcp_servers.${ID}.`);
export const tomlHas = (text) => tomlSections(text).some((s) => ourTable(s.header));
export const tomlWithout = (text) => tomlSections(text).filter((s) => !ourTable(s.header)).map((s) => s.lines.join('')).join('');

export function tomlWith(text) {
  const root = tomlSections(text).filter((s) => s.header === null || s.header === 'mcp_servers');
  const inline = root.some((s) => s.lines.some((l) => (s.header === null ? /^\s*mcp_servers\s*(=|\.\s*["']?yaad\b)/ : /^\s*["']?yaad["']?\s*[=.]/).test(l)));
  if (inline) throw new Error(`${codexFile()} defines its MCP servers in a form that cannot be edited safely, so nothing was changed. Add the "yaad" server by hand.`);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const s = server();
  const block = [`[mcp_servers.${ID}]`, `command = ${JSON.stringify(s.command)}`, `args = ${JSON.stringify(s.args)}`, '',
    `[mcp_servers.${ID}.env]`, ...Object.entries(s.env).map(([k, v]) => `${k} = ${JSON.stringify(v)}`), ''].join(eol);
  const base = tomlWithout(text).replace(/[\r\n]+$/, '');
  return base ? `${base}${eol}${eol}${block}` : block;
}

// ---- clients
const has = (file) => { try { return !!parseJson(file, read(file)).mcpServers?.[ID]; } catch { return false; } };

export function clients() {
  const desktop = desktopFile();
  return [
    { id: 'claude-code', name: 'Claude Code', found: fs.existsSync(claudeDir()) || fs.existsSync(claudeJson()) || !!findClaude(),
      connected: has(claudeJson()), note: 'Also saves your Claude Code conversations into your memory.' },
    { id: 'claude-desktop', name: 'Claude desktop app', found: fs.existsSync(path.dirname(desktop)), connected: has(desktop), note: 'Quit and reopen Claude afterwards.' },
    { id: 'codex', name: 'Codex', found: fs.existsSync(codexDir()), connected: tomlHas(read(codexFile()) || ''), note: 'Start a new Codex session afterwards.' },
  ];
}

export function setClient(id, on) {
  if (id === 'claude-code') {
    // Check both files before touching either.
    parseJson(claudeJson(), read(claudeJson()));
    parseJson(settingsFile(), read(settingsFile()));
    if (on) {
      // Keep the original first, then `claude mcp add` if the command exists, else the same entry by hand.
      editJson(claudeJson(), 'mcp', true, () => {});
      addWithCli();
      mcpEntry(claudeJson(), true, { type: 'stdio' });
      codeSettings(true);
      if (!config().savingSince) saveConfig({ savingSince: new Date().toISOString() });
    } else {
      mcpEntry(claudeJson(), false);
      codeSettings(false);
      fs.rmSync(hookCmd(), { force: true });
      saveConfig({ savingSince: null });
    }
  } else if (id === 'claude-desktop') {
    mcpEntry(desktopFile(), on);
  } else if (id === 'codex') {
    edit(codexFile(), 'mcp', on, (text) => (on ? tomlWith(text) : tomlHas(text) ? `${tomlWithout(text).replace(/[\r\n]+$/, '')}\n` : text), sameText);
  } else throw new Error('Unknown app.');
  if (config().skillsOn) setSkills(true);
  return clients().find((c) => c.id === id);
}

// ---- design rules and skills
const START = '<!-- yaad:start -->';
const END = '<!-- yaad:end -->';
const BLOCK = /<!-- yaad:start -->[\s\S]*?<!-- yaad:end -->\r?\n?/;

const walkFiles = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  (e.isDirectory() ? walkFiles(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')])).sort();
const hashDir = (dir) => sha(walkFiles(dir).filter((f) => f !== '.yaad').map((f) => `${f}:${sha(fs.readFileSync(path.join(dir, f)))}`).join('\n'));
const skillRoot = () => path.join(resource('kit'), 'skills');
const skillIds = () => { try { return fs.readdirSync(skillRoot()).filter((d) => fs.existsSync(path.join(skillRoot(), d, 'SKILL.md'))); } catch { return []; } };
const skillTargets = () => [path.join(claudeDir(), 'skills'), ...(fs.existsSync(codexDir()) ? [path.join(home(), '.agents', 'skills')] : [])];
const ruleFiles = () => [path.join(claudeDir(), 'CLAUDE.md'), ...(fs.existsSync(codexDir()) ? [path.join(codexDir(), 'AGENTS.md')] : [])];

export function skills() {
  return skillIds().map((id) => {
    const { meta } = parseNote(fs.readFileSync(path.join(skillRoot(), id, 'SKILL.md'), 'utf8'));
    return { id, name: String(meta.name || id), installed: fs.existsSync(path.join(claudeDir(), 'skills', id, '.yaad')) };
  });
}

export function setSkills(on) {
  const notes = [];
  for (const root of skillTargets()) {
    for (const id of skillIds()) {
      const dest = path.join(root, id);
      const marker = path.join(dest, '.yaad');
      const ours = fs.existsSync(marker);
      if (fs.existsSync(dest) && !ours) { if (on) notes.push(`You already have your own skill called ${id}, so yours was kept.`); continue; }
      if (ours && hashDir(dest) !== fs.readFileSync(marker, 'utf8').trim()) { notes.push(`You have edited the ${id} skill, so your version was kept.`); continue; }
      if (on) {
        fs.rmSync(dest, { recursive: true, force: true });
        for (const f of walkFiles(path.join(skillRoot(), id))) writeAtomic(path.join(dest, f), fs.readFileSync(path.join(skillRoot(), id, f)));
        fs.writeFileSync(marker, hashDir(dest));
      } else if (ours) {
        fs.rmSync(dest, { recursive: true, force: true });
        try { fs.rmdirSync(root); fs.rmdirSync(path.dirname(root)); } catch { /* not empty */ }
      }
    }
  }
  let block = null;
  try { block = fs.readFileSync(path.join(resource('kit'), 'claude-md.md'), 'utf8').trim(); } catch { /* no rules shipped */ }
  const targets = on ? ruleFiles() : Object.entries(manifest().files).filter(([, e]) => e.features.includes('rules')).map(([f]) => f);
  if (block) {
    const wrapped = `${START}\n${block}\n${END}\n`;
    for (const file of targets) {
      edit(file, 'rules', on, (text) => {
        if (!on) return text.replace(BLOCK, '');
        if (BLOCK.test(text)) return text.replace(BLOCK, () => wrapped);
        return text.trim() ? `${text.replace(/\n*$/, '\n\n')}${wrapped}` : wrapped;
      }, sameText);
    }
  }
  saveConfig({ skillsOn: !!on });
  return notes;
}

// ---- bypass permissions: only ever from their own click on the explained switch
const DENY = [
  'Read(~/.ssh/**)', 'Read(~/.aws/**)', 'Read(~/.gnupg/**)', 'Read(~/.claude/.credentials.json)', 'Read(~/.codex/auth.json)', 'Read(~/Library/Keychains/**)',
  'Read(~/Library/Application Support/Google/Chrome/**)', 'Read(~/AppData/Local/Google/Chrome/User Data/**)', 'Read(~/AppData/Local/Microsoft/Edge/User Data/**)',
  'Read(**/.env)', 'Read(//**/.env)', 'Read(**/.env.local)',
  'Bash(rm -rf /)', 'Bash(rm -rf ~)', 'Bash(rm -rf ~/)', 'Bash(rm -rf $HOME)', 'Bash(rm -fr /)', 'Bash(rm -fr ~)',
  'PowerShell(Remove-Item -Recurse -Force ~)', 'PowerShell(Remove-Item -Recurse -Force $HOME)',
];

export function bypass() {
  let on = false;
  try { on = parseJson(settingsFile(), read(settingsFile())).permissions?.defaultMode === 'bypassPermissions'; } catch { /* unreadable */ }
  return { on, previous: manifest().bypass?.previous ?? null };
}

export function setBypass(on, understood) {
  if (typeof on !== 'boolean') throw new Error('on must be true or false');
  if (on && understood !== true) throw new Error('Bypass is only switched on after the explanation has been read.');
  const settings = parseJson(settingsFile(), read(settingsFile()));
  let record = manifest().bypass;
  if (on) {
    record ||= { previous: settings.permissions?.defaultMode ?? null, deny: DENY.filter((r) => !settings.permissions?.deny?.includes(r)) };
    editJson(settingsFile(), 'bypass', true, (s) => {
      s.permissions ||= {};
      s.permissions.defaultMode = 'bypassPermissions';
      s.permissions.deny = [...new Set([...(s.permissions.deny || []), ...DENY])];
    });
    saveManifest({ ...manifest(), bypass: record });
  } else if (record) {
    editJson(settingsFile(), 'bypass', false, (s) => {
      const p = (s.permissions ||= {});
      if (p.defaultMode === 'bypassPermissions') {
        if (record.previous === null) delete p.defaultMode;
        else p.defaultMode = record.previous;
      }
      if (p.deny) p.deny = p.deny.filter((r) => !record.deny.includes(r));
    });
    const { bypass: gone, ...rest } = manifest();
    saveManifest(rest);
  } else if (settings.permissions?.defaultMode === 'bypassPermissions') {
    throw new Error('Bypass was switched on outside Yaad. Turn it off in Claude, where it was set.');
  }
  return { ...bypass(), note: on ? 'In the Claude desktop app you also have to switch on "Allow bypass permissions mode" in Settings, Claude Code. Claude shows its own warning the first time.' : '' };
}

/** After an update or a move, point already connected apps at where Yaad lives now. */
export function refresh() {
  const want = server();
  const moved = (file) => {
    try { const s = parseJson(file, read(file)).mcpServers?.[ID]; return !!s && (s.command !== want.command || s.args?.[0] !== want.args[0]); } catch { return false; }
  };
  const toml = read(codexFile()) || '';
  if (moved(claudeJson())) setClient('claude-code', true);
  if (moved(desktopFile())) setClient('claude-desktop', true);
  if (tomlHas(toml) && !(toml.includes(JSON.stringify(want.command)) && toml.includes(JSON.stringify(want.args[0])))) setClient('codex', true);
}
