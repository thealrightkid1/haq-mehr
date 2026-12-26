import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mock, test } from 'node:test';
import { fakeHome, get, json, put } from './helpers.mjs';
import { config, log, saveConfig, vaultDir, writeAtomic } from '../engine/paths.mjs';
import { addMemory, ensureVault, memories, retireMemory, updateMemory } from '../engine/notes.mjs';
import { search } from '../engine/search.mjs';
import { isPublicAddress, safeFetch } from '../engine/net.mjs';
import { addPin, boards, pageMeta } from '../engine/boards.mjs';
import { connect, parseFeed } from '../engine/sources.mjs';
import { ingest, redact, sweep } from '../engine/sessions.mjs';
import { callTool } from '../engine/tools.mjs';
import { moveVault } from '../engine/move.mjs';
import { createApi } from '../engine/api.mjs';

const app = path.join(import.meta.dirname, '..');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('only public addresses count as public', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd12::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'nonsense']) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ['1.1.1.1', '172.32.0.1', '151.101.0.84', '2606:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
});

test('fetching refuses this computer, however it is written, and anything but http', async () => {
  let hits = 0;
  const server = http.createServer((_q, r) => { hits++; r.end('secret'); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const { port } = server.address();
  for (const h of ['127.0.0.1', 'localhost', '2130706433', '0x7f.1', '0177.0.0.1', '127.1', '[::1]', '[::ffff:127.0.0.1]', '0.0.0.0']) await assert.rejects(safeFetch(`http://${h}:${port}/`), undefined, h);
  for (const u of ['file:///etc/passwd', 'ftp://example.com/', 'data:text/plain,x', 'nonsense']) await assert.rejects(safeFetch(u), undefined, u);
  assert.equal(hits, 0);
  server.close();
});

test('a public site cannot redirect to the local network, loop, or send too much', async (t) => {
  t.after(() => mock.restoreAll());
  let reply;
  mock.method(http, 'get', (url, options, done) => {
    const req = new EventEmitter();
    let dead = false;
    req.destroy = (e) => { dead = true; if (e) queueMicrotask(() => req.emit('error', e)); };
    queueMicrotask(() => {
      const res = Object.assign(new EventEmitter(), { destroy() {}, headers: {}, statusCode: 200, ...reply(url) });
      done(res);
      queueMicrotask(() => { for (const c of res.body || []) res.emit('data', c); if (!dead) res.emit('end'); });
    });
    return req;
  });
  for (const to of ['http://127.0.0.1:7863/', 'http://[::1]/', 'http://169.254.169.254/latest', 'file:///etc/passwd']) {
    reply = () => ({ statusCode: 302, headers: { location: to } });
    await assert.rejects(safeFetch('http://1.1.1.1/'), /local network|Only http/, to);
  }
  reply = () => ({ statusCode: 302, headers: { location: '/again' } });
  await assert.rejects(safeFetch('http://1.1.1.1/'), /redirects/);
  reply = () => ({ body: [Buffer.alloc(600), Buffer.alloc(600)] });
  await assert.rejects(safeFetch('http://1.1.1.1/', { limit: 1000 }), /too large/);
  reply = () => ({ body: [Buffer.from('hi')] });
  assert.equal((await safeFetch('http://1.1.1.1/')).body.toString(), 'hi');
});

test('hostile pages and feeds stay quick, and only web links are kept', () => {
  const start = Date.now();
  pageMeta('<meta property="og:title" '.repeat(50000), 'https://a.example/');
  pageMeta('<title>'.repeat(200000), 'https://a.example/');
  parseFeed('<item><link>'.repeat(300000), 'https://a.example/');
  assert.ok(Date.now() - start < 3000, `${Date.now() - start} ms`);
  const m = pageMeta('<title>T</title><meta content="A &amp; B" property="og:title"><meta name="twitter:image" content="/i.jpg">', 'https://a.example/x');
  assert.deepEqual([m.title, m.imageUrl], ['A & B', 'https://a.example/i.jpg']);
  assert.equal(parseFeed('<rss><item><title>One</title><link>https://a.example/1</link><description>&lt;img src="https://a.example/1.jpg"&gt;</description></item></rss>', 'https://a.example/')[0].title, 'One');
});

test('notes: add, change, forget, and odd titles', () => {
  fakeHome();
  ensureVault();
  assert.ok(memories().length > 10, 'starter memories');
  const m = addMemory({ text: 'line one\nline: two', title: '../../evil: "x" / CON', type: 'like', tags: ['a, b', "it's"] });
  assert.deepEqual(memories().find((x) => x.id === m.id).tags, ['a, b', "it's"]);
  assert.ok(!fs.existsSync(path.join(vaultDir(), '..', 'evil')));
  assert.equal(updateMemory(m.id, { text: 'new' }).text, 'new');
  assert.equal(retireMemory(m.id, 'why'), true);
  assert.ok(!memories().some((x) => x.id === m.id));
  assert.ok(fs.readdirSync(path.join(vaultDir(), 'Memory/_Retired')).length === 1);
  assert.throws(() => addMemory({ text: '  ' }));
});

test('search: words, typos, synonyms, order and forgetting', () => {
  fakeHome();
  const a = addMemory({ text: 'Prefers enormous condensed typography on posters', type: 'like' });
  const b = addMemory({ text: 'Works best late at night with loud music', type: 'how-i-work' });
  const first = (q) => search(q)[0]?.id;
  assert.equal(first('condensed typography'), a.id);
  assert.equal(first('typografy condensd'), a.id);
  assert.equal(first('late night music'), b.id);
  assert.ok(search('font').some((r) => r.id === a.id));
  assert.deepEqual(search(''), []);
  assert.deepEqual(search('the and of'), []);
  assert.equal(search('posters', { kind: 'pin' }).length, 0);
  retireMemory(b.id);
  assert.ok(!search('late night music').some((r) => r.id === b.id));
});

test('memory_read stays inside the vault', { skip: process.platform === 'win32' && 'links need rights on Windows' }, async () => {
  const home = fakeHome();
  ensureVault();
  put(path.join(home, 'secret.md'), 'TOP SECRET');
  fs.symlinkSync(path.join(home, 'secret.md'), path.join(vaultDir(), 'Inbox/link.md'));
  fs.symlinkSync(home, path.join(vaultDir(), 'Inbox/dir'));
  for (const p of ['../secret.md', 'Inbox/../../secret.md', path.join(home, 'secret.md'), 'Inbox/link.md', 'Inbox/dir/secret.md', '..\\secret.md', 'Profile.md\0']) {
    assert.doesNotMatch(String(await callTool('memory_read', { path: p }).catch((e) => e.message)), /TOP SECRET/, p);
  }
  assert.match(await callTool('memory_read', { path: 'Profile.md' }), /Name:/);
  assert.equal(search('SECRET').length, 0);
});

test('pins: only real local images, only web links, never a network path', async () => {
  const home = fakeHome();
  const text = put(path.join(home, 'x.png'), 'not an image');
  await assert.rejects(addPin({ imagePath: text }), /not an image/);
  for (const p of ['\\\\server\\share\\a.png', '//server/share/a.png']) await assert.rejects(addPin({ imagePath: p }), /on this computer/);
  await assert.rejects(connect('\\\\server\\share'), /on this computer/);
  await assert.rejects(addPin({ url: 'javascript:alert(1)' }), /http/);
  const pin = await addPin({ bytes: PNG, board: '../../out', title: 'dot' });
  assert.ok(path.resolve(vaultDir(), pin.path).startsWith(path.join(vaultDir(), 'Boards') + path.sep));
  assert.equal(boards()[0].pins[0].title, 'dot');
  fs.mkdirSync(path.join(home, 'pics'));
  fs.writeFileSync(path.join(home, 'pics/a.png'), PNG);
  assert.equal((await connect(path.join(home, 'pics'), 'Pics')).added, 1);
});

test('files: written whole, broken settings kept aside', () => {
  const home = fakeHome();
  const f = put(path.join(home, '.yaad/config.json'), '{broken');
  saveConfig({ name: 'x' });
  assert.equal(config().name, 'x');
  assert.ok(fs.readdirSync(path.dirname(f)).some((n) => n.startsWith('config.json.broken')));
  writeAtomic(path.join(home, 'deep/er/file'), 'a');
  assert.deepEqual(fs.readdirSync(path.join(home, 'deep/er')), ['file']);
  log('x');
});

test('the vault moves whole, and the old one is kept', () => {
  const home = fakeHome();
  const m = addMemory({ text: 'moving day' });
  const old = vaultDir();
  assert.throws(() => moveVault(path.join(old, 'Inbox')), /outside/);
  assert.equal(vaultDir(), old);
  fs.mkdirSync(path.join(home, 'Else where'));
  moveVault(path.join(home, 'Else where'));
  assert.equal(vaultDir(), path.join(home, 'Else where', 'MemoryBase'));
  assert.ok(memories().some((x) => x.id === m.id));
  assert.ok(fs.readdirSync(home).some((n) => n.startsWith('MemoryBase (old')));
});

test('obvious secrets are cut out, ordinary talk is not', () => {
  const key = ['sk', 'ant', 'api03', 'abcdefghij1234567890'].join('-');
  for (const [text, gone] of [
    [`use ${key} please`, key], ['password: hunter2!', 'hunter2'], ['my password is hunter2', 'hunter2'], ['{"api_key": "abc123xyz"}', 'abc123xyz'],
    ['Authorization: Bearer abcdef1234567890', 'abcdef1234567890'], ['postgres://me:s3cret@db.example/x', 's3cret'], ['deploy --token abcd1234', 'abcd1234'],
    ['-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----', 'MIIabc'], ['card 4242 4242 4242 4242 ok', '4242 4242'], ['API_TOKEN=zzz999', 'zzz999'],
  ]) assert.ok(!redact(text).includes(gone), redact(text));
  for (const t of ['The secret is good kerning.', 'Order 1766736000000 shipped', 'Look at https://example.com/a:b', 'A token of my love']) assert.equal(redact(t), t);
});

test('conversations: nothing is read until she says so, only from Claude, and without secrets', () => {
  const home = fakeHome();
  const line = (o) => `${JSON.stringify({ timestamp: '2026-01-02T03:04:05Z', cwd: '/x/poster', ...o })}\n`;
  const text = line({ type: 'user', message: { content: 'My password: hunter2, make a poster' } }) + line({ type: 'assistant', message: { content: [{ type: 'thinking', thinking: 'hidden' }, { type: 'text', text: 'Done' }] } }) +
    line({ type: 'custom-title', customTitle: 'token=abc123 poster' });
  const file = put(path.join(home, '.claude/projects/p/abcdef12-3.jsonl'), text);
  const hook = (f) => spawnSync(process.execPath, [path.join(app, 'hook.mjs')], { input: JSON.stringify({ transcript_path: f }), env: { ...process.env } });
  assert.equal(ingest(file), null);
  assert.equal(sweep(), 0);
  assert.equal(hook(file).status, 0);
  assert.ok(!fs.existsSync(path.join(vaultDir(), 'Sessions')) || !fs.readdirSync(path.join(vaultDir(), 'Sessions')).length);
  saveConfig({ savingSince: '2020-01-01T00:00:00Z' });
  assert.equal(ingest(put(path.join(home, 'elsewhere.jsonl'), text)), null);
  const note = ingest(file);
  assert.match(get(note), /make a poster/);
  assert.doesNotMatch(get(note) + note, /hunter2|hidden|abc123/);
  fs.rmSync(note);
  assert.equal(hook(file).status, 0);
  for (let i = 0; i < 50 && !fs.existsSync(note); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  assert.ok(fs.existsSync(note), 'the hook saved it');
});

test('HTTP: host, origin, token, traversal and the bypass switch', async (t) => {
  const home = fakeHome('darwin');
  put(path.join(home, 'secret.png'), 'x');
  const api = await createApi({ widgetsDir: path.join(app, 'widgets'), port: 0, windowKey: 'window-secret' });
  t.after(() => api.close());
  const raw = (route, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: api.port, path: route, method, headers }, (res) => {
      let text = '';
      res.on('data', (d) => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, text, headers: res.headers }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const post = (route, body, headers = {}) => raw(route, { method: 'POST', headers: { 'X-Home-Token': api.token, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

  assert.equal((await raw('/api/data')).status, 200);
  assert.equal((await raw('/api/data', { headers: { Host: 'evil.example' } })).status, 403);
  assert.equal((await raw('/api/data', { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await raw('/api/data', { headers: { Origin: 'null' } })).status, 403);
  assert.equal((await raw('/api/data')).headers['access-control-allow-origin'], undefined);
  assert.equal((await raw('/api/memory', { method: 'POST', body: '{}' })).status, 403);
  assert.equal((await post('/api/memory', { text: 'hello' })).status, 200);
  for (const b of ['nonsense', '[]', '{}']) assert.equal((await post('/api/memory', b)).status, 400, b);
  assert.equal((await post('/api/memory/forget', { id: 'none' })).status, 404);
  assert.equal((await raw('/api/data', { method: 'DELETE' })).status, 405);

  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fREADME.md', '/..%5cREADME.md', '/widgets/../main.js', '/widgets/%2e%2e%2fmain.js', '/widgets/..%2f..%2fREADME.md', '/.git/config', '/%00', '/lib/flora.js%2f..%2f..%2f..%2fREADME.md']) {
    assert.ok([400, 403, 404].includes((await raw(p)).status), p);
  }
  fs.symlinkSync(path.join(home, 'secret.png'), path.join(vaultDir(), 'Boards/_media/l.png'));
  for (const p of ['/media/l.png', '/media/..%2f..%2f..%2fsecret.png', '/media/x.svg', '/media/']) assert.equal((await raw(p)).status, 404, p);
  assert.equal((await raw('/lib/flora.js')).status, 200);

  await post('/api/settings', '{"__proto__":{"bad":1},"world":"spiral","nested":{"a":1}}');
  await post('/api/settings', { nested: { b: 2 } });
  const { settings } = JSON.parse((await raw('/api/data')).text);
  assert.deepEqual(settings, { world: 'spiral', nested: { a: 1, b: 2 } });
  assert.equal({}.bad, undefined);

  const file = path.join(home, '.claude/settings.json');
  const on = { on: true, understood: true };
  assert.equal((await post('/api/setup/bypass', on)).status, 403);
  assert.equal((await post('/api/setup/bypass', on, { 'X-Yaad-Window': 'guess' })).status, 403);
  assert.equal((await post('/api/setup/bypass', { on: true }, { 'X-Yaad-Window': 'window-secret' })).status, 400);
  assert.ok(!fs.existsSync(file));
  assert.equal(JSON.parse((await post('/api/setup/bypass', on, { 'X-Yaad-Window': 'window-secret' })).text).bypass.on, true);
  assert.equal(json(file).permissions.defaultMode, 'bypassPermissions');
  assert.equal(JSON.parse((await post('/api/setup/bypass', { on: false })).text).bypass.on, false);
  assert.ok(!fs.existsSync(file));

  const setup = JSON.parse((await post('/api/setup/connect', { client: 'claude-code', on: true })).text);
  assert.deepEqual([setup.saving, setup.clients[0].connected, setup.firstRun], [{ on: false, available: true }, true, true]);
  assert.equal(JSON.parse((await post('/api/setup/saving', { on: true })).text).saving.on, true);
  assert.equal(JSON.parse((await post('/api/setup/name', { name: 'Begum\n' })).text).name, 'Begum');
  assert.match(get(path.join(vaultDir(), 'Profile.md')), /Name: Begum/);
  assert.equal(JSON.parse((await post('/api/setup/done', {})).text).firstRun, false);
});

test('HTTP: a change to a note is announced', async (t) => {
  fakeHome();
  const api = await createApi({ port: 0 });
  t.after(() => api.close());
  const res = await fetch(`${api.origin}/api/events`);
  const reader = res.body.getReader();
  addMemory({ text: 'written by another program' });
  let text = '';
  while (!text.includes('event: changed')) text += new TextDecoder().decode((await reader.read()).value);
  await reader.cancel();
});

test('MCP: both handshakes, bad input, and nothing but protocol on stdout', async () => {
  fakeHome();
  const child = spawn(process.execPath, [path.join(app, 'mcp.mjs')], { env: { ...process.env }, stdio: ['pipe', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  const say = (m) => child.stdin.write(`${typeof m === 'string' ? m : JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  say({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  say({ method: 'notifications/initialized' });
  say({ id: 2, method: 'tools/list' });
  say('garbage');
  say({ id: 3, method: 'tools/call', params: { name: 'memory_remember', arguments: { text: 'x', type: 'nope' } } });
  say({ id: 4, method: 'tools/call', params: { name: '__proto__' } });
  say({ id: 5, method: 'nope' });
  say({ id: 6, method: 'server/discover', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } });
  child.stdin.end();
  await new Promise((r) => { child.on('close', r); });
  const by = new Map(out.trim().split('\n').map((l) => JSON.parse(l)).map((m) => [m.id, m]));
  assert.equal(by.get(1).result.protocolVersion, '2025-06-18');
  assert.ok(by.get(2).result.tools.every((x) => x.inputSchema.type === 'object' && !x.run));
  assert.equal(by.get(null).error.code, -32700);
  assert.equal(by.get(3).result.isError, true);
  assert.equal(by.get(4).error.code, -32602);
  assert.equal(by.get(5).error.code, -32601);
  assert.ok(by.get(6).result.supportedVersions.includes('2026-07-28'));
});
