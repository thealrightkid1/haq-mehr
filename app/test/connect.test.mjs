import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fakeHome, get, json, put, snapshot } from './helpers.mjs';
import { host, saveConfig } from '../engine/paths.mjs';
import { bypass, clients, desktopFiles, refresh, setBypass, setClient, setSaving, setSkills, tomlHas, tomlWith, tomlWithout } from '../connect.mjs';

const CLAUDE = '{"numStartups": 12, "oauthAccount": {"x": 1},\n "projects": {"/a": {"allowedTools": [], "mcpServers": {}}}, "mcpServers": {"other": {"command": "npx", "args": ["-y", "thing"]}}}';
const SETTINGS = '{\n    "permissions": {"allow": ["Bash(ls:*)"], "defaultMode": "plan"},\n    "hooks": {"Stop": [{"hooks": [{"type": "command", "command": "say done"}]}]}\n}\n';
const TOML = 'model = "gpt-5"\r\n\r\n# my servers\r\n[mcp_servers.docs]\r\ncommand = "npx"\r\nargs = [\r\n  "-y", # [not.a.header]\r\n  "docs",\r\n]\r\n\r\n[projects."/a/b"]\r\ntrust_level = "trusted"\r\n';
const connected = (id) => clients().find((c) => c.id === id).connected;

for (const platform of ['darwin', 'win32']) {
  const desktop = (home) => (platform === 'darwin' ? path.join(home, 'Library/Application Support/Claude') : path.join(home, 'AppData/Roaming/Claude'));

  test(`${platform}: connect then disconnect puts every byte back`, async () => {
    const home = fakeHome(platform);
    put(path.join(home, '.claude.json'), CLAUDE);
    put(path.join(home, '.claude/settings.json'), SETTINGS);
    put(path.join(home, '.claude/CLAUDE.md'), '# mine\n\nBe nice.');
    put(path.join(desktop(home), 'claude_desktop_config.json'), '{"globalShortcut":""}');
    put(path.join(home, '.codex/config.toml'), TOML);
    const before = snapshot(home);

    for (const c of ['claude-code', 'claude-desktop', 'codex']) assert.equal(setClient(c, true).connected, true, c);
    await setSaving(true);
    setSkills(true);
    setBypass(true, true);

    const entry = json(path.join(home, '.claude.json')).mcpServers.yaad;
    assert.equal(entry.type, 'stdio');
    assert.equal(entry.command, host.execPath);
    assert.ok(entry.args[0].endsWith('mcp.mjs'));
    assert.deepEqual(entry.env, { ELECTRON_RUN_AS_NODE: '1' });
    assert.deepEqual(json(path.join(home, '.claude.json')).projects, JSON.parse(CLAUDE).projects);
    const settings = json(path.join(home, '.claude/settings.json'));
    assert.ok(settings.permissions.allow.includes('mcp__yaad') && settings.permissions.allow.includes('Bash(ls:*)'));
    assert.equal(settings.hooks.Stop.length, 2);
    assert.equal(settings.hooks.SessionEnd.length, 1);
    const toml = get(path.join(home, '.codex/config.toml'));
    assert.ok(toml.startsWith(TOML.trimEnd()));
    assert.ok(toml.includes(`command = ${JSON.stringify(host.execPath)}`));
    assert.ok(fs.existsSync(path.join(home, '.claude/skills/design-eye/SKILL.md')));
    assert.ok(fs.existsSync(path.join(home, '.agents/skills/design-eye/SKILL.md')));
    assert.ok(get(path.join(home, '.claude/CLAUDE.md')).startsWith('# mine'));

    setBypass(false);
    setSkills(false);
    for (const c of ['codex', 'claude-code', 'claude-desktop']) assert.equal(setClient(c, false).connected, false, c);
    assert.deepEqual(snapshot(home), before);
    assert.ok(!fs.existsSync(path.join(home, '.agents')));
    assert.ok(!fs.existsSync(path.join(home, '.claude/skills')));
  });

  test(`${platform}: from nothing back to nothing`, async () => {
    const home = fakeHome(platform);
    for (const c of ['claude-code', 'claude-desktop', 'codex']) setClient(c, true);
    await setSaving(true);
    setSkills(true);
    setBypass(true, true);
    for (const c of ['claude-code', 'claude-desktop', 'codex']) setClient(c, false);
    setSkills(false);
    setBypass(false);
    assert.deepEqual(snapshot(home), {});
  });
}

test('connecting twice changes nothing the second time, and changes made meanwhile survive', () => {
  const home = fakeHome('darwin');
  const file = put(path.join(home, '.claude.json'), CLAUDE);
  setClient('claude-code', true);
  const once = get(file);
  setClient('claude-code', true);
  assert.equal(get(file), once);
  const live = json(file);
  live.numStartups = 13;
  live.projects['/new'] = { allowedTools: [], mcpServers: {} };
  live.mcpServers.later = { command: 'y' };
  fs.writeFileSync(file, JSON.stringify(live, null, 2));
  setClient('claude-code', false);
  delete live.mcpServers.yaad;
  assert.deepEqual(json(file), live);
});

test('a file that cannot be read as settings is never touched', async () => {
  const home = fakeHome('darwin');
  const bad = '{"mcpServers": {"a": 1,}, // mine\n';
  const files = [path.join(home, '.claude.json'), path.join(home, '.claude/settings.json'), path.join(home, 'Library/Application Support/Claude/claude_desktop_config.json')];
  for (const f of files) put(f, bad);
  const toml = put(path.join(home, '.codex/config.toml'), 'a = [1, 2\n[x]\n');
  for (const c of ['claude-code', 'claude-desktop', 'codex']) for (const on of [true, false]) assert.throws(() => setClient(c, on), /nothing was changed/, `${c} ${on}`);
  assert.throws(() => setBypass(true, true), /nothing was changed/);
  for (const f of files) assert.equal(get(f), bad);
  assert.equal(get(toml), 'a = [1, 2\n[x]\n');
});

test('one bad file stops both halves of Claude Code', () => {
  const home = fakeHome('darwin');
  const good = put(path.join(home, '.claude.json'), CLAUDE);
  put(path.join(home, '.claude/settings.json'), '[]');
  assert.throws(() => setClient('claude-code', true));
  assert.equal(get(good), CLAUDE);
});

test('settings in an unusual shape are left alone', () => {
  const home = fakeHome('darwin');
  const f = put(path.join(home, '.claude.json'), '{"mcpServers": []}');
  assert.throws(() => setClient('claude-code', true), /usual form/);
  assert.equal(get(f), '{"mcpServers": []}');
});

test('the original is backed up privately, links are followed and permissions kept', { skip: process.platform === 'win32' }, () => {
  const home = fakeHome('darwin');
  const real = put(path.join(home, 'dotfiles/claude.json'), CLAUDE);
  fs.chmodSync(real, 0o600);
  fs.symlinkSync(real, path.join(home, '.claude.json'));
  setClient('claude-code', true);
  assert.ok(fs.lstatSync(path.join(home, '.claude.json')).isSymbolicLink());
  assert.ok(json(real).mcpServers.yaad);
  assert.equal(fs.statSync(real).mode & 0o777, 0o600);
  const copies = fs.readdirSync(path.join(home, '.yaad/backups'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
  const copy = copies.find((p) => p.endsWith('.claude.json'));
  assert.equal(get(copy), CLAUDE);
  assert.equal(fs.statSync(copy).mode & 0o077, 0);
});

test('still disconnects when our own records are lost', () => {
  const home = fakeHome('darwin');
  setClient('claude-code', true);
  setClient('codex', true);
  fs.rmSync(path.join(home, '.yaad/manifest.json'));
  setClient('claude-code', false);
  setClient('codex', false);
  assert.equal(connected('claude-code'), false);
  assert.equal(connected('codex'), false);
});

test('Windows: the Store build of Claude, alone, beside the ordinary one, and with only ordinary settings', () => {
  const file = 'claude_desktop_config.json';
  const at = (home) => [path.join(home, 'AppData/Roaming/Claude', file), path.join(home, 'AppData/Local/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude', file)];
  let home = fakeHome('win32');
  let [plain, store] = at(home);
  fs.mkdirSync(path.join(home, 'AppData/Local/Packages/Claude_pzs8sxrjxfjjc'), { recursive: true });
  assert.equal(clients()[1].found, true);
  setClient('claude-desktop', true);
  assert.ok(json(store).mcpServers.yaad);
  setClient('claude-desktop', false);
  assert.ok(!fs.existsSync(store) && !fs.existsSync(plain));

  put(plain, '{"a":1}');
  assert.deepEqual(desktopFiles(), [plain]); // a new Store copy would hide these settings
  put(store, '{"b":2}');
  setClient('claude-desktop', true);
  assert.ok(json(store).mcpServers.yaad && json(plain).mcpServers.yaad);
  setClient('claude-desktop', false);
  assert.deepEqual([get(plain), get(store)], ['{"a":1}', '{"b":2}']);
});

test('Codex: only our tables change', () => {
  fakeHome('win32');
  const mixed = `${tomlWith(TOML)}\n# about the next one\n[tools]\nweb = true\n`;
  assert.ok(tomlHas(mixed));
  const out = tomlWithout(mixed);
  assert.ok(!out.includes('yaad') && out.includes('# about the next one\n[tools]\nweb = true') && out.includes('# [not.a.header]'));
  assert.throws(() => tomlWith('mcp_servers = { a = { command = "x" } }\n'), /by hand/);
  assert.throws(() => tomlWith('[mcp_servers]\nyaad = { command = "x" }\n'), /by hand/);
  assert.ok(!tomlHas('note = """\n[mcp_servers.yaad]\n"""\n'));
});

test('bypass: needs understood, remembers what was there and restores it', () => {
  const home = fakeHome('darwin');
  const file = put(path.join(home, '.claude/settings.json'), SETTINGS);
  for (const u of [undefined, false, 'true', 1]) assert.throws(() => setBypass(true, u), /explanation/);
  assert.throws(() => setBypass('yes', true));
  assert.equal(get(file), SETTINGS);
  assert.deepEqual(bypass(), { on: false, previous: null });
  setBypass(true, true);
  assert.deepEqual([bypass().on, bypass().previous, json(file).permissions.defaultMode], [true, 'plan', 'bypassPermissions']);
  setBypass(true, true); // twice must not forget the first value
  assert.equal(bypass().previous, 'plan');
  setBypass(false);
  assert.equal(get(file), SETTINGS);
});

test('bypass: a mode she changed herself meanwhile wins, and one she set herself is not ours to undo', () => {
  const home = fakeHome('darwin');
  const file = put(path.join(home, '.claude/settings.json'), '{"permissions":{"deny":["Read(**/.env)"]}}');
  setBypass(true, true);
  const live = json(file);
  live.permissions.defaultMode = 'acceptEdits';
  fs.writeFileSync(file, JSON.stringify(live));
  setBypass(false);
  assert.deepEqual(json(file), { permissions: { defaultMode: 'acceptEdits', deny: ['Read(**/.env)'] } });
  fs.writeFileSync(file, '{"permissions":{"defaultMode":"bypassPermissions"}}');
  setBypass(true, true);
  assert.throws(() => setBypass(false), /outside Yaad/);
  assert.equal(get(file), '{"permissions":{"defaultMode":"bypassPermissions"}}');
});

test('connecting never switches on saving, skills or bypass', async () => {
  const home = fakeHome('darwin');
  await assert.rejects(setSaving(true), /Connect Claude Code/);
  setClient('claude-code', true);
  const s = json(path.join(home, '.claude/settings.json'));
  assert.deepEqual(s, { permissions: { allow: ['mcp__yaad'] } });
  assert.ok(!fs.existsSync(path.join(home, '.claude/skills')));
  await setSaving(true);
  assert.ok(json(path.join(home, '.claude/settings.json')).hooks.Stop);
  await setSaving(false);
  assert.deepEqual(json(path.join(home, '.claude/settings.json')), s);
});

test('skills: hers are kept, whether she wrote them or edited ours', () => {
  const home = fakeHome('darwin');
  const mine = put(path.join(home, '.claude/skills/design-eye/SKILL.md'), 'mine');
  assert.ok(setSkills(true).some((n) => n.includes('design-eye')));
  assert.equal(get(mine), 'mine');
  const edited = path.join(home, '.claude/skills/tidy-memory/SKILL.md');
  fs.appendFileSync(edited, '\nand this');
  setSkills(false);
  assert.ok(get(edited).endsWith('and this'));
  assert.equal(get(mine), 'mine');
  assert.ok(!fs.existsSync(path.join(home, '.claude/skills/inspo-boards')));
});

test('after a move, connected apps follow; from a disk image nothing is written', () => {
  const home = fakeHome('darwin');
  for (const c of ['claude-code', 'claude-desktop', 'codex']) setClient(c, true);
  saveConfig({});
  host.execPath = '/Volumes/Yaad/Yaad.app/Contents/MacOS/Yaad';
  const before = snapshot(home);
  refresh();
  assert.deepEqual(snapshot(home), before);
  assert.throws(() => setClient('claude-code', true), /Applications/);
  host.execPath = '/Users/x/Applications/Yaad.app/Contents/MacOS/Yaad';
  refresh();
  assert.equal(json(path.join(home, '.claude.json')).mcpServers.yaad.command, host.execPath);
  assert.ok(get(path.join(home, '.codex/config.toml')).includes(host.execPath));
});
