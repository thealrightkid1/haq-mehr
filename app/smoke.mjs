// --smoke: the whole app in a throwaway home. Prints what passed and what did not, then exits 0 or 1.
import { app, BrowserWindow, nativeImage } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { appDir, dataDir, home, host, vaultDir } from './engine/paths.mjs';

const fail = (message) => { throw new Error(message); };
const within = (ms, what, promise) => {
  let timer;
  return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${what} took longer than ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(timer));
};
// A build machine may have no graphics card. That is not a fault of the page.
const noGpu = /webgl|gpu|GroupMarker|swiftshader|autoplay/i;

/** Collects everything that goes wrong in a page. */
function listen(contents) {
  const errors = [];
  contents.on('console-message', (e) => { if (e.level === 'error' && !noGpu.test(e.message)) errors.push(`${e.message} (${path.basename(e.sourceId || '')}:${e.lineNumber})`); });
  contents.on('did-fail-load', (_e, code, text, url) => errors.push(`${text || code} ${url}`));
  contents.on('render-process-gone', (_e, d) => errors.push(`page crashed: ${d.reason}`));
  contents.on('preload-error', (_e, _file, err) => errors.push(`preload: ${err.message}`));
  return errors;
}
const settle = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runSmoke({ api, widgets, openHome, version }) {
  const checks = [];
  const check = async (name, fn) => {
    let line;
    try { const note = await within(45000, name, Promise.resolve().then(fn)); line = { ok: true, name, note }; }
    catch (e) { line = { ok: false, name, note: e.message }; }
    checks.push(line);
    console.log(`${line.ok ? 'ok  ' : 'FAIL'} ${name}${line.note ? `: ${line.note}` : ''}`);
  };
  const get = async (route) => {
    const res = await fetch(api.origin + route, { signal: AbortSignal.timeout(15000) });
    return res.ok ? res : fail(`${route} answered ${res.status}`);
  };
  const post = async (route, body, headers = {}) => fetch(api.origin + route, { method: 'POST', body: Buffer.isBuffer(body) ? body : JSON.stringify(body), headers: { 'X-Home-Token': api.token, ...headers } });
  const say = async (route, body) => { const res = await post(route, body); const out = await res.json(); return res.ok ? out : fail(out.error); };

  await check('throwaway home', () => (home().includes('yaad-smoke-') && dataDir().startsWith(home()) && vaultDir().startsWith(home()) ? home() : fail(`using ${home()}`)));
  await check('home page carries the token', async () => { if (!(await (await get('/')).text()).includes(api.token)) fail('no token in the page'); });
  for (const route of ['/api/ping', '/api/data', '/api/setup', '/api/widgets', '/api/today']) await check(`GET ${route}`, async () => { await (await get(route)).json(); });
  await check('starter memories', async () => { const n = (await (await get('/api/data')).json()).memories.length; return n ? `${n}` : fail('none'); });
  await check('add, find, change and forget a note', async () => {
    const m = await say('/api/memory', { text: 'Smoke test zebra crossing', type: 'like' });
    const find = async (q) => (await (await get(`/api/search?q=${q}`)).json()).results.some((r) => r.id === m.id);
    if (!(await find('zebra'))) fail('not found after adding');
    await say('/api/memory/update', { id: m.id, text: 'Smoke test giraffe crossing' });
    if (!(await find('giraffe'))) fail('not found after changing');
    await say('/api/memory/forget', { id: m.id });
    if (await find('giraffe')) fail('still found after forgetting');
  });
  await check('pin an image', async () => {
    const png = nativeImage.createFromBitmap(Buffer.alloc(40 * 30 * 4, 160), { width: 40, height: 30 }).toPNG();
    const pin = await (await post('/api/pin/upload?board=Smoke&name=dot.png', png, { 'Content-Type': 'image/png' })).json();
    if (!pin.image?.endsWith('.jpg')) fail(pin.error || 'not resized');
    await get(`/media/${path.basename(pin.image)}`);
  });
  await check('requests without the token or from another site are refused', async () => {
    const bare = await fetch(`${api.origin}/api/memory`, { method: 'POST', body: '{}' });
    const foreign = await post('/api/memory', { text: 'x' }, { Origin: 'https://example.com' });
    if (bare.status !== 403 || foreign.status !== 403) fail(`${bare.status}, ${foreign.status}`);
  });
  await check('connect and disconnect', async () => {
    const file = path.join(home(), '.claude.json');
    const before = '{"theme":"dark","mcpServers":{"other":{"command":"x"}}}';
    fs.writeFileSync(file, before);
    await say('/api/setup/connect', { client: 'claude-code', on: true });
    const entry = JSON.parse(fs.readFileSync(file, 'utf8')).mcpServers.yaad;
    if (!fs.existsSync(entry.command) || !fs.existsSync(entry.args[0])) fail(`points at something missing: ${JSON.stringify(entry)}`);
    await say('/api/setup/connect', { client: 'claude-code', on: false });
    if (fs.readFileSync(file, 'utf8') !== before) fail('the file was not put back');
  });
  await check('bypass is refused outside the window', async () => {
    const res = await post('/api/setup/bypass', { on: true, understood: true });
    if (res.status !== 403) fail(`${res.status}`);
  });
  await check('MCP server through this app', mcp);

  await check('home window', async () => {
    const win = openHome();
    const errors = listen(win.webContents);
    if (win.webContents.isLoading()) await new Promise((r) => { win.webContents.once('did-stop-loading', r); });
    await settle(4000);
    const page = await win.webContents.executeJavaScript('({ inApp: !!window.yaad?.inApp, node: typeof require !== "undefined" || typeof process !== "undefined", text: document.body.innerText.length, parts: document.body.querySelectorAll("*").length })');
    if (page.node) fail('the page can reach Node');
    if (!page.inApp) fail('the bridge is missing');
    if (!page.parts) fail('the page is empty');
    if (errors.length) fail(errors.join(' | '));
    return `${page.parts} elements`;
  });
  await check('bypass works from the window, with the explanation, and undoes itself', async () => {
    const js = (body) => openHome().webContents.executeJavaScript(`fetch('/api/setup/bypass',{method:'POST',headers:{'X-Home-Token':${JSON.stringify(api.token)}},body:${JSON.stringify(JSON.stringify(body))}}).then(async r=>[r.status,await r.json()])`);
    const [refused] = await js({ on: true });
    const [done, state] = await js({ on: true, understood: true });
    const [undone, after] = await js({ on: false });
    if (refused !== 400 || done !== 200 || !state.bypass.on || undone !== 200 || after.bypass.on) fail(`${refused} ${done} ${undone} ${JSON.stringify([state.error, after.error])}`);
    if (fs.existsSync(path.join(home(), '.claude', 'settings.json'))) fail('settings.json was left behind');
  });

  const list = widgets?.list() || [];
  await check('widgets', () => (widgets ? (list.length ? `${list.length}` : fail('the list is empty')) : app.isPackaged ? fail('the widget manager is missing') : 'no widget manager yet, skipped'));
  for (const w of list) {
    await check(`widget page ${w.id}`, async () => {
      const win = new BrowserWindow({ show: false, width: 700, height: 700, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
      try {
        const errors = listen(win.webContents);
        await win.loadURL(`${api.origin}/widgets/${w.id}.html`);
        await settle(2000);
        if (!await win.webContents.executeJavaScript('document.body.querySelectorAll("*").length')) errors.push('the page is empty');
        if (errors.length) fail(errors.join(' | '));
      } finally { win.destroy(); }
    });
    await check(`widget window ${w.id}`, async () => {
      const seen = [];
      const watch = (_e, contents) => seen.push(listen(contents));
      app.on('web-contents-created', watch);
      try {
        await widgets.open(w.id);
        await settle(1500);
        if (!widgets.list().find((x) => x.id === w.id).open) fail('it did not open');
        await widgets.close(w.id);
        await settle(400);
        if (widgets.list().find((x) => x.id === w.id).open) fail('it did not close');
        if (seen.flat().length) fail(seen.flat().join(' | '));
      } finally { app.off('web-contents-created', watch); }
    });
  }

  const ok = checks.every((c) => c.ok);
  const summary = `${ok ? 'PASS' : 'FAIL'}: ${checks.filter((c) => c.ok).length} of ${checks.length} checks, Yaad ${version}, ${process.platform} ${process.arch}, ${app.isPackaged ? 'packaged' : 'from source'}`;
  console.log(summary);
  if (process.env.YAAD_SMOKE_OUT) fs.writeFileSync(process.env.YAAD_SMOKE_OUT, `${checks.map((c) => `${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.note ? `: ${c.note}` : ''}`).join('\n')}\n${summary}\n`);
  return ok;
}

/** Starts mcp.mjs exactly as Claude and Codex do, and has a short conversation with it. */
function mcp() {
  const child = spawn(host.execPath, [path.join(appDir(), 'mcp.mjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const waiting = new Map();
  let buffer = '', noise = '', id = 0;
  child.stderr.on('data', (d) => { noise += d; });
  child.stdout.setEncoding('utf8');
  const broken = new Promise((_, no) => {
    child.on('error', no);
    child.on('exit', (code) => no(new Error(`the server stopped (${code}): ${noise.slice(0, 300)}`)));
    child.stdout.on('data', (d) => {
      buffer += d;
      for (let at; (at = buffer.indexOf('\n')) >= 0;) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        try { const m = JSON.parse(line); waiting.get(m.id)?.(m); } catch { no(new Error(`not protocol: ${line.slice(0, 200)}`)); }
      }
    });
  });
  broken.catch(() => {});
  const ask = (method, params) => {
    const mine = ++id;
    const answer = new Promise((yes) => waiting.set(mine, yes));
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: mine, method, params })}\n`);
    return Promise.race([answer, broken]).then((m) => (m.error ? fail(m.error.message) : m.result));
  };
  const call = async (name, args) => { const r = await ask('tools/call', { name, arguments: args }); return r.isError ? fail(r.content[0].text) : r.content[0].text; };
  return within(30000, 'the conversation', (async () => {
    const hello = await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    const { tools } = await ask('tools/list', {});
    const saved = await call('memory_remember', { text: 'Likes a lonely umbrella under sodium light', type: 'like' });
    if (!(await call('memory_search', { query: 'umbrella' })).includes('sodium light')) fail('the new memory was not found');
    await call('memory_forget', { memory_id: /\bm\d{8}-\w+/.exec(saved)[0] });
    if ((await call('memory_search', { query: 'umbrella' })).includes('sodium light')) fail('the memory was not forgotten');
    return `${tools.length} tools, protocol ${hello.protocolVersion}`;
  })()).finally(() => child.kill());
}
