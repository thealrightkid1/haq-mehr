// Adds and removes Yaad in Claude Code, the Claude desktop app and Codex, the design rules and skills,
// and the permissions switch. Every file is backed up first, and undoing puts the original bytes back
// when nothing else in the file has changed.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { appDir, config, dataDir, home, host, readJson, resource, saveConfig, writeAtomic } from './engine/paths.mjs';
import { parseNote, sha } from './engine/notes.mjs';
import { claudeDir, saving } from './engine/sessions.mjs';

const ID = 'yaad';
const windows = () => host.platform === 'win32';
const claudeJson = () => (process.env.CLAUDE_CONFIG_DIR ? path.join(claudeDir(), '.claude.json') : path.join(home(), '.claude.json'));
const settingsFile = () => path.join(claudeDir(), 'settings.json');
const codexDir = () => process.env.CODEX_HOME || path.join(home(), '.codex');
const codexFile = () => path.join(codexDir(), 'config.toml');
const hookCmd = () => path.join(dataDir(), 'hook.cmd');

/**
 * Every settings file the Claude desktop app may read on this computer. On Windows the Store build works on its own
 * copy inside its package folder and falls back to the ordinary one, so a copy is never started next to a file
 * that already has settings in it: it would hide them.
 */
export function desktopFiles() {
  const file = 'claude_desktop_config.json';
  if (host.platform === 'darwin') return [path.join(home(), 'Library', 'Application Support', 'Claude', file)];
  if (!windows()) return [path.join(process.env.XDG_CONFIG_HOME || path.join(home(), '.config'), 'Claude', file)];
  const local = process.env.LOCALAPPDATA || path.join(home(), 'AppData', 'Local');
  let packages = [];
  try { packages = fs.readdirSync(path.join(local, 'Packages')).filter((d) => /^Claude_/i.test(d)); } catch { /* no Store apps */ }
  const all = [path.join(process.env.APPDATA || path.join(home(), 'AppData', 'Roaming'), 'Claude', file),
    ...packages.map((d) => path.join(local, 'Packages', d, 'LocalCache', 'Roaming', 'Claude', file))];
  const existing = all.filter((f) => fs.existsSync(f));
  return existing.length ? existing : all;
}
const desktopFound = () => desktopFiles().some((f) => fs.existsSync(path.dirname(f)) || /[\\/]Packages[\\/]/.test(f));

export function server() {
  const env = { ELECTRON_RUN_AS_NODE: '1' };
  for (const k of ['YAAD_HOME', 'YAAD_VAULT']) if (process.env[k]) env[k] = process.env[k];
  return { command: host.execPath, args: [path.join(appDir(), 'mcp.mjs')], env };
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
  // Only she can read these: the originals can hold her sign-in.
  const dir = path.join(dataDir(), 'backups', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  let dest, n = 0;
  do dest = path.join(dir, `${sha(file).slice(0, 6)}${n ? `-${n}` : ''}-${path.basename(file)}`); while (fs.existsSync(dest) && ++n);
  fs.writeFileSync(dest, text, { mode: 0o600, flag: 'wx' });
  return dest;
}

/**
 * Add or remove one feature of ours in a file. `change(text, original)` returns the new text and throws if the file cannot
 * be understood, in which case nothing has been touched. The untouched original is remembered until the last feature goes.
 */
function edit(file, feature, on, change, same) {
  const m = manifest();
  const known = Object.hasOwn(m.files, file);
  const entry = known ? m.files[file] : { features: [] };
  const current = read(file);
  if (!on && current === null) {
    if (known) { delete m.files[file]; saveManifest(m); }
    return;
  }
  const first = on && !entry.features.length;
  const original = first ? current : entry.original ? read(entry.original) : null;
  let next = change(current ?? '', original);
  if (first) {
    entry.existed = current !== null;
    entry.original = current === null ? null : backup(file, current);
  }
  entry.features = entry.features.filter((f) => f !== feature);
  if (on) entry.features.push(feature);
  if (entry.features.length) m.files[file] = entry;
  else if (known) {
    delete m.files[file];
    if (!entry.existed && same(next, '')) next = null;
    else if (original !== null && same(next, original)) next = original;
  }
  if (next !== current) {
    if (current !== null && !first) backup(file, current);
    // Written down first, so a crash in between can still be undone.
    if (on) saveManifest(m);
    if (next === null) fs.rmSync(file, { force: true });
    else writeAtomic(file, next, current === null ? { mode: 0o600 } : {});
  }
  saveManifest(m);
}

const sameText = (a, b) => (a ?? '').replace(/\r/g, '').trim() === (b ?? '').replace(/\r/g, '').trim();
/** `paths` are the containers we may have made. Empty ones go again, unless they were there before us. */
function editJson(file, feature, on, paths, mutate) {
  edit(file, feature, on, (text, original) => {
    const data = parseJson(file, text);
    const before = structuredClone(data);
    mutate(data);
    if (!on) {
      let was = {};
      try { was = original === null ? {} : parseJson(file, original); } catch { /* only used to compare */ }
      for (const keys of paths) {
        const at = (root) => keys.slice(0, -1).reduce((o, k) => o?.[k], root);
        const parent = at(data), last = keys.at(-1), v = parent?.[last];
        if (v && typeof v === 'object' && !Object.keys(v).length && (at(was)?.[last] === undefined || at(before)?.[last] === undefined)) delete parent[last];
      }
    }
    if (isDeepStrictEqual(data, before)) return text;
    const indent = /\n([ \t]+)"/.exec(text)?.[1] || 2;
    const out = `${JSON.stringify(data, null, indent)}${!text || text.endsWith('\n') ? '\n' : ''}`;
    return text.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out;
  }, (a, b) => { try { return isDeepStrictEqual(parseJson(file, a), parseJson(file, b)); } catch { return false; } });
}

/** A container inside a settings file, made if missing. Anything of another shape is left alone. */
function container(file, parent, key, list = false) {
  if (parent[key] === undefined || parent[key] === null) parent[key] = list ? [] : {};
  if (typeof parent[key] !== 'object' || Array.isArray(parent[key]) !== list) throw new Error(`"${key}" in ${file} is not in the usual form, so nothing was changed.`);
  return parent[key];
}

// ---- Claude Code and Claude desktop
function findClaude() {
  const dirs = [...(process.env.PATH || '').split(path.delimiter), path.join(home(), '.local', 'bin'), path.join(home(), '.claude', 'local'),
    ...(windows() ? [] : ['/opt/homebrew/bin', '/usr/local/bin'])];
  return dirs.filter((d) => path.isAbsolute(d)).map((d) => path.join(d, windows() ? 'claude.exe' : 'claude')).find((p) => fs.existsSync(p));
}

function mcpEntry(file, on, extra = {}) {
  editJson(file, 'mcp', on, [['mcpServers']], (data) => {
    const servers = container(file, data, 'mcpServers');
    if (on) servers[ID] = { ...extra, ...server() };
    else delete servers[ID];
  });
}

/** Lets Claude use Yaad's own tools without asking each time. */
const RULE = `mcp__${ID}`;
function allowRule(on) {
  const file = settingsFile();
  const had = !!parseJson(file, read(file)).permissions?.allow?.includes?.(RULE);
  if (on ? had : !manifest().allowAdded) return;
  editJson(file, 'allow', on, [['permissions', 'allow'], ['permissions']], (s) => {
    const p = container(file, s, 'permissions'), allow = container(file, p, 'allow', true);
    p.allow = on ? [...allow, RULE] : allow.filter((r) => r !== RULE);
  });
  saveManifest({ ...manifest(), allowAdded: on });
}

function hookEntry() {
  if (!windows()) return { type: 'command', command: '/usr/bin/env', args: ['YAAD_HOOK=1', 'ELECTRON_RUN_AS_NODE=1', host.execPath, path.join(appDir(), 'hook.mjs')], timeout: 15 };
  // Hooks cannot set environment variables, so on Windows a short script sets the one Electron needs.
  const q = (p) => `"${p.startsWith(home() + path.sep) ? `%USERPROFILE%${p.slice(home().length).replaceAll('%', '%%')}` : p.replaceAll('%', '%%')}"`;
  const lines = ['@echo off', 'chcp 65001 >nul', 'set "ELECTRON_RUN_AS_NODE=1"', `${q(host.execPath)} ${q(path.join(appDir(), 'hook.mjs'))}`];
  writeAtomic(hookCmd(), `${lines.join('\r\n')}\r\n`);
  return { type: 'command', command: 'cmd.exe', args: ['/d', '/c', hookCmd()], timeout: 15 };
}
const isOurHook = (h) => Array.isArray(h?.args) && (h.args.includes('YAAD_HOOK=1') || h.args.includes(hookCmd()));
const HOOKS = ['Stop', 'SessionEnd'];

function hooks(on) {
  const file = settingsFile();
  parseJson(file, read(file));
  const entry = on ? hookEntry() : null;
  editJson(file, 'hook', on, [...HOOKS.map((e) => ['hooks', e]), ['hooks']], (s) => {
    const all = container(file, s, 'hooks');
    for (const event of HOOKS) {
      const groups = container(file, all, event, true)
        .map((g) => (Array.isArray(g?.hooks) && g.hooks.some(isOurHook) ? { ...g, hooks: g.hooks.filter((h) => !isOurHook(h)) } : g))
        .filter((g) => !Array.isArray(g?.hooks) || g.hooks.length || Object.keys(g).length > 1);
      all[event] = on ? [...groups, { hooks: [entry] }] : groups;
    }
  });
  if (!on) fs.rmSync(hookCmd(), { force: true });
}

/** Older Claude Code would run this kind of hook without its arguments, so it has to be new enough on Windows. */
async function hooksWork() {
  const claude = windows() && process.platform === 'win32' && findClaude();
  if (!claude) return true;
  const text = await new Promise((resolve) => { execFile(claude, ['--version'], { timeout: 15000, windowsHide: true }, (_e, out) => resolve(String(out || ''))); });
  const v = /(\d+)\.(\d+)\.(\d+)/.exec(text)?.slice(1).map(Number);
  return !v || (v[0] - 2 || v[1] - 1 || v[2] - 139) >= 0;
}

export const savingState = () => ({ on: saving(), available: has(claudeJson()) });

/** Saving conversations: a separate choice, off until she makes it. */
export async function setSaving(on) {
  if (typeof on !== 'boolean') throw new Error('on must be true or false');
  if (on) {
    if (!has(claudeJson())) throw new Error('Connect Claude Code first.');
    if (!(await hooksWork())) throw new Error('This needs a newer Claude Code. Update it, then try again.');
  }
  hooks(on);
  saveConfig({ savingSince: on ? config().savingSince || new Date().toISOString() : null });
  return { ...savingState(), note: on ? 'New Claude Code conversations are saved in your memory folder, on this computer. Obvious passwords, keys and card numbers are cut out first, but not every secret looks like one.' : '' };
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
  if (depth || quote) throw new Error(`${codexFile()} is not valid TOML, so nothing was changed. Fix or move that file and try again.`);
  return sections;
}
const ourTable = (h) => h === `mcp_servers.${ID}` || !!h?.startsWith(`mcp_servers.${ID}.`);
export const tomlHas = (text) => { try { return tomlSections(text).some((s) => ourTable(s.header)); } catch { return false; } };
/** Our tables go; comments that sit under them belong to whatever comes next, so those stay. */
export const tomlWithout = (text) => tomlSections(text).map((s) => {
  if (!ourTable(s.header)) return s.lines.join('');
  const end = s.lines.findLastIndex((l) => !/^\s*(#.*)?\r?\n?$/.test(l)) + 1;
  const rest = s.lines.slice(end).join('');
  return rest.includes('#') ? rest.replace(/^\s*\n/, '') : '';
}).join('');

export function tomlWith(text) {
  const root = tomlSections(text).filter((s) => s.header === null || s.header === 'mcp_servers');
  const inline = root.some((s) => s.lines.some((l) => (s.header === null ? /^\s*mcp_servers\s*(=|\.\s*["']?yaad\b)/ : /^\s*["']?yaad["']?\s*[=.]/).test(l)));
  if (inline) throw new Error(`${codexFile()} defines its MCP servers in a form that cannot be edited safely, so nothing was changed. Add the "yaad" server by hand.`);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const s = server();
  const block = [`[mcp_servers.${ID}]`, `command = ${JSON.stringify(s.command)}`, `args = ${JSON.stringify(s.args)}`, 'startup_timeout_sec = 30', '',
    `[mcp_servers.${ID}.env]`, ...Object.entries(s.env).map(([k, v]) => `${k} = ${JSON.stringify(v)}`), ''].join(eol);
  const base = tomlWithout(text).replace(/[\r\n]+$/, '');
  return base ? `${base}${eol}${eol}${block}` : block;
}

// ---- clients
const has = (file) => { try { return !!parseJson(file, read(file)).mcpServers?.[ID]; } catch { return false; } };

export function clients() {
  return [
    { id: 'claude-code', name: 'Claude Code', found: fs.existsSync(claudeDir()) || fs.existsSync(claudeJson()) || !!findClaude(),
      connected: has(claudeJson()), note: 'Start a new session afterwards. Claude can then use Yaad without asking each time.' },
    { id: 'claude-desktop', name: 'Claude desktop app', found: desktopFound(), connected: desktopFiles().some(has), note: 'Quit and reopen Claude afterwards.' },
    { id: 'codex', name: 'Codex', found: fs.existsSync(codexDir()), connected: tomlHas(read(codexFile()) || ''), note: 'Start a new Codex session afterwards.' },
  ];
}

/** True while Yaad runs from the disk image or from the copy macOS makes of a fresh download: that place will not last. */
export const isTemporary = () => host.platform === 'darwin' && /^\/Volumes\/|\/AppTranslocation\//.test(host.execPath);

export function setClient(id, on) {
  if (typeof on !== 'boolean') throw new Error('on must be true or false');
  if (on && isTemporary()) throw new Error('Move Yaad into your Applications folder first, then open it from there.');
  if (id === 'claude-code') {
    // Check both files before touching either.
    parseJson(claudeJson(), read(claudeJson()));
    parseJson(settingsFile(), read(settingsFile()));
    mcpEntry(claudeJson(), on, { type: 'stdio' });
    allowRule(on);
    if (!on) { hooks(false); saveConfig({ savingSince: null }); }
  } else if (id === 'claude-desktop') {
    const files = desktopFiles();
    for (const f of files) parseJson(f, read(f));
    for (const f of files) mcpEntry(f, on);
  } else if (id === 'codex') {
    edit(codexFile(), 'mcp', on, (text) => (on ? tomlWith(text) : tomlSections(text).some((s) => ourTable(s.header)) ? `${tomlWithout(text).replace(/[\r\n]+$/, '')}\n` : text), sameText);
  } else throw new Error('Unknown app.');
  if (on && config().skillsOn) setSkills(true);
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
        if (ours && hashDir(dest) === hashDir(path.join(skillRoot(), id))) continue; // already the current one
        const missing = [root, path.dirname(root)].filter((d) => !fs.existsSync(d));
        if (missing.length) saveManifest({ ...manifest(), madeDirs: [...(manifest().madeDirs || []), ...missing] });
        fs.rmSync(dest, { recursive: true, force: true });
        for (const f of walkFiles(path.join(skillRoot(), id))) writeAtomic(path.join(dest, f), fs.readFileSync(path.join(skillRoot(), id, f)));
        fs.writeFileSync(marker, hashDir(dest));
      } else if (ours) {
        fs.rmSync(dest, { recursive: true, force: true });
        for (const d of [root, path.dirname(root)]) if (manifest().madeDirs?.includes(d)) try { fs.rmdirSync(d); } catch { /* not empty yet */ }
      }
    }
  }
  let block = null;
  try { block = fs.readFileSync(path.join(resource('kit'), 'claude-md.md'), 'utf8').trim(); } catch { /* no rules shipped */ }
  if (!on) saveManifest({ ...manifest(), madeDirs: undefined });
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
    // Already on by someone else's hand: there is nothing for us to change, or to undo later.
    if (!record && settings.permissions?.defaultMode === 'bypassPermissions') return bypass();
    record ||= { previous: settings.permissions?.defaultMode ?? null, deny: DENY.filter((r) => !settings.permissions?.deny?.includes(r)) };
    const had = !!manifest().bypass;
    saveManifest({ ...manifest(), bypass: record }); // first, so the way back is never lost
    try { editJson(settingsFile(), 'bypass', true, [], (s) => {
      const p = container(settingsFile(), s, 'permissions');
      p.deny = [...new Set([...container(settingsFile(), p, 'deny', true), ...DENY])];
      p.defaultMode = 'bypassPermissions';
    }); } catch (e) {
      if (!had) { const { bypass: gone, ...rest } = manifest(); saveManifest(rest); }
      throw e;
    }
  } else if (record) {
    editJson(settingsFile(), 'bypass', false, [['permissions', 'deny'], ['permissions']], (s) => {
      const p = container(settingsFile(), s, 'permissions');
      if (p.defaultMode === 'bypassPermissions') {
        if (record.previous === null) delete p.defaultMode;
        else p.defaultMode = record.previous;
      }
      if (Array.isArray(p.deny)) p.deny = p.deny.filter((r) => !record.deny.includes(r));
    });
    const { bypass: gone, ...rest } = manifest();
    saveManifest(rest);
  } else if (settings.permissions?.defaultMode === 'bypassPermissions') {
    throw new Error('Bypass was switched on outside Yaad. Turn it off in Claude, where it was set.');
  }
  return { ...bypass(), note: on ? 'In the Claude desktop app you also have to switch on "Allow bypass permissions mode" in Settings, Claude Code. Claude shows its own warning the first time.' : '' };
}

/** After an update or a move, point already connected apps at where Yaad lives now. Each on its own: one bad file must not stop the rest. */
export function refresh(report = () => {}) {
  if (isTemporary()) return;
  const want = server();
  const each = (name, fn) => { try { fn(); } catch (e) { report(`refresh ${name}: ${e.message}`); } };
  const moved = (file) => {
    const s = parseJson(file, read(file)).mcpServers?.[ID];
    return !!s && (s.command !== want.command || s.args?.[0] !== want.args[0]);
  };
  each('claude-code', () => { if (moved(claudeJson())) setClient('claude-code', true); });
  each('hook', () => { if (saving() && has(claudeJson())) hooks(true); });
  each('claude-desktop', () => { if (desktopFiles().some(moved)) setClient('claude-desktop', true); });
  each('codex', () => {
    const toml = read(codexFile()) || '';
    if (tomlHas(toml) && !(toml.includes(JSON.stringify(want.command)) && toml.includes(JSON.stringify(want.args[0])))) setClient('codex', true);
  });
  each('skills', () => { if (config().skillsOn) setSkills(true); });
}
