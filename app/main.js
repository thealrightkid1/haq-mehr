// Yaad's main process: the local server, the home window, the tray and the widgets.
import { app, BrowserWindow, Menu, Tray, dialog, globalShortcut, nativeImage, nativeTheme, screen, session, shell } from 'electron';
import * as electron from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appDir, config, dataDir, log, saveConfig, vaultDir } from './engine/paths.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const smoke = process.argv.includes('--smoke');
const mac = process.platform === 'darwin';

if (smoke) {
  // Everything goes into a throwaway home, so a test never touches the real one.
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'yaad-smoke-'));
  Object.assign(process.env, { HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
    YAAD_HOME: path.join(home, '.yaad'), YAAD_VAULT: path.join(home, 'MemoryBase') });
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.CODEX_HOME;
}
app.setName('Yaad');
app.setPath('userData', path.join(dataDir(), 'electron'));

let api, tray, widgets, home;
let shortcut = config().shortcut || 'CommandOrControl+Shift+Y';

/** nativeImage reads JPEG and PNG. Other formats stay as they came; the windows can show them anyway. */
function processImage(buffer) {
  let image = nativeImage.createFromBuffer(buffer);
  if (image.isEmpty()) return null;
  if (image.getSize().width > 1000) image = image.resize({ width: 1000, quality: 'best' });
  if (image.getSize().height > 2400) image = image.resize({ height: 2400, quality: 'best' });
  const { width: w, height: h } = image.getSize();
  const small = image.resize({ width: 24, height: 24, quality: 'good' }).toBitmap(); // BGRA
  const bins = new Map();
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i + 3 < small.length; i += 4) {
    const px = [small[i + 2], small[i + 1], small[i]];
    r += px[0]; g += px[1]; b += px[2]; n++;
    const key = px.map((v) => v >> 6).join();
    const bin = bins.get(key) || [0, 0, 0, 0];
    bins.set(key, [bin[0] + px[0], bin[1] + px[1], bin[2] + px[2], bin[3] + 1]);
  }
  const hex = (list) => `#${list.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  const palette = [...bins.values()].sort((a, c) => c[3] - a[3]).slice(0, 5).map((x) => hex([x[0] / x[3], x[1] / x[3], x[2] / x[3]]));
  return { buffer: image.toJPEG(84), ext: 'jpg', w, h, tone: hex([r / n, g / n, b / n]), palette };
}

// ---- every window, ours or the widgets', stays on our own origin
app.on('web-contents-created', (_e, contents) => {
  const outside = (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };
  const ours = (url) => api && (url === api.origin || url.startsWith(`${api.origin}/`));
  contents.setWindowOpenHandler(({ url }) => { if (!ours(url)) outside(url); return { action: 'deny' }; });
  contents.on('will-navigate', (event, url) => { if (!ours(url)) { event.preventDefault(); outside(url); } });
  contents.on('will-redirect', (event, url) => { if (!ours(url)) event.preventDefault(); });
  contents.on('will-attach-webview', (event) => event.preventDefault());
});

// ---- home window
function windowState() {
  const s = config().windowState || {};
  const visible = s.x !== undefined && screen.getAllDisplays().some(({ workArea: a }) => s.x < a.x + a.width - 100 && s.x + s.width > a.x + 100 && s.y >= a.y && s.y < a.y + a.height - 100);
  return { width: s.width || 1200, height: s.height || 800, ...(visible ? { x: s.x, y: s.y } : {}), max: s.max };
}

function openHome() {
  if (home && !home.isDestroyed()) {
    if (home.isMinimized()) home.restore();
    home.show();
    home.focus();
    return home;
  }
  const { max, ...bounds } = windowState();
  const dark = nativeTheme.shouldUseDarkColors;
  home = new BrowserWindow({
    ...bounds, minWidth: 420, minHeight: 520, show: false, title: 'Yaad', icon: path.join(here, 'build', 'icon.png'),
    backgroundColor: dark ? '#1a1918' : '#efedea',
    titleBarStyle: mac ? 'hiddenInset' : 'hidden',
    ...(mac ? {} : { titleBarOverlay: { color: '#00000000', symbolColor: dark ? '#efebe6' : '#22201e', height: 36 }, autoHideMenuBar: true }),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  if (max) home.maximize();
  // With no title bar, the top strip of the page is what drags the window.
  home.webContents.on('did-finish-load', () => home.webContents.insertCSS(
    'body::before{content:"";position:fixed;top:0;left:80px;right:150px;height:14px;z-index:2147483647;-webkit-app-region:drag}'));
  home.once('ready-to-show', () => home.show());
  const remember = () => {
    if (home.isDestroyed() || home.isMinimized()) return;
    saveConfig({ windowState: { ...home.getNormalBounds(), max: home.isMaximized() } });
  };
  home.on('close', remember);
  home.on('closed', () => { home = null; });
  home.loadURL(`${api.origin}/`);
  return home;
}

// ---- tray, shortcut, login
const getLogin = () => app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
const setLogin = (on) => { app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }); buildTray(); };

function toggleTeach() {
  if (widgets) widgets.toggle('teach');
  else openHome();
}

function setShortcut(value) {
  const next = String(value || '').trim();
  if (!next) return;
  globalShortcut.unregisterAll();
  let ok = false;
  try { ok = globalShortcut.register(next, toggleTeach); } catch { /* not a valid accelerator */ }
  if (!ok) {
    globalShortcut.register(shortcut, toggleTeach);
    throw new Error('That shortcut is taken or not valid.');
  }
  shortcut = next;
  saveConfig({ shortcut });
}

function buildTray() {
  if (smoke) return;
  if (!tray) {
    const icon = nativeImage.createFromPath(path.join(here, 'build', 'tray.png'));
    tray = new Tray(mac ? icon.resize({ width: 18, height: 18 }) : icon);
    tray.setToolTip('Yaad');
    tray.on('double-click', openHome);
    if (!mac) tray.on('click', openHome);
  }
  let items = [];
  try {
    items = (widgets?.list() || []).map((w) => ({ label: w.name, type: 'checkbox', checked: !!w.open,
      click: async (item) => { await widgets[item.checked ? 'open' : 'close'](w.id); buildTray(); api.changed(); } }));
  } catch (e) { log(`widgets: ${e.message}`); }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Yaad', click: openHome },
    { label: 'Teach it', accelerator: shortcut, click: toggleTeach },
    ...(items.length ? [{ label: 'Widgets', submenu: items }] : []),
    { type: 'separator' },
    { label: 'Start at login', type: 'checkbox', checked: getLogin(), click: (item) => setLogin(item.checked) },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

async function loadWidgets() {
  if (!fs.existsSync(path.join(here, 'widgets', 'manager.mjs'))) return null;
  try {
    const { createWidgets } = await import('./widgets/manager.mjs');
    const store = { get: config, set: saveConfig, dir: dataDir(), vault: vaultDir() };
    return await createWidgets({ origin: api.origin, config: store, electron });
  } catch (e) {
    log(`widgets: ${e.stack || e.message}`);
    return null;
  }
}

// ---- start
async function start() {
  const { setImageProcessor } = await import('./engine/boards.mjs');
  const { createApi } = await import('./engine/api.mjs');
  setImageProcessor(processImage);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(permission === 'clipboard-sanitized-write'));
  if (!mac) Menu.setApplicationMenu(null);
  api = await createApi({
    widgetsDir: path.join(here, 'widgets'), widgets: () => widgets, port: smoke ? 0 : undefined,
    actions: {
      openHome, openVault: () => shell.openPath(vaultDir()), quit: () => setTimeout(() => app.quit(), 100),
      shortcut: () => shortcut, setShortcut, getLogin, setLogin,
    },
  });
  widgets = await loadWidgets();
  if (smoke) return runSmoke();

  buildTray();
  try { globalShortcut.register(shortcut, toggleTeach); } catch (e) { log(`shortcut: ${e.message}`); }
  if (mac && app.isPackaged && !app.isInApplicationsFolder()) {
    const { response } = await dialog.showMessageBox({ message: 'Move Yaad to Applications?', detail: 'Claude and Codex look for it there. Otherwise the connection can break.', buttons: ['Move', 'Not now'], defaultId: 0, cancelId: 1 });
    if (response === 0) { try { if (app.moveToApplicationsFolder()) return; } catch (e) { log(`move: ${e.message}`); } }
  }
  if (app.isPackaged) {
    try { (await import('./connect.mjs')).refresh(); } catch (e) { log(`refresh: ${e.message}`); }
  }
  if (!process.argv.includes('--hidden') || !config().setupDone) openHome();

  const catchUp = async () => {
    try {
      (await import('./engine/sessions.mjs')).sweep();
      await (await import('./engine/sources.mjs')).sync({ hours: 6 });
    } catch (e) { log(`catch up: ${e.message}`); }
  };
  setTimeout(catchUp, 3000);
  setInterval(catchUp, 6 * 36e5);
}

/** --smoke: start hidden, try every GET route and the MCP server through this binary, print JSON, exit. */
async function runSmoke() {
  const out = { ok: false, version: app.getVersion(), packaged: app.isPackaged, checks: {} };
  const check = async (name, fn) => {
    try { out.checks[name] = (await fn()) ?? true; } catch (e) { out.checks[name] = `FAIL: ${e.message}`; }
  };
  const get = async (route) => {
    const res = await fetch(api.origin + route, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`${res.status}`);
    return res;
  };
  const post = (route, body, headers = {}) => fetch(api.origin + route, { method: 'POST', body, headers: { 'X-Home-Token': api.token, ...headers } });
  const png = nativeImage.createFromBitmap(Buffer.alloc(40 * 30 * 4, 160), { width: 40, height: 30 }).toPNG();

  await check('GET /', async () => { if (!(await (await get('/')).text()).includes(api.token)) throw new Error('no token in page'); });
  for (const route of ['/api/ping', '/api/data', '/api/search?q=contrast', '/api/setup', '/api/widgets', '/api/today']) {
    await check(`GET ${route}`, async () => { await (await get(route)).json(); });
  }
  await check('GET /api/events', async () => {
    const stop = new AbortController();
    const res = await fetch(`${api.origin}/api/events`, { signal: stop.signal });
    stop.abort();
    if (res.status !== 200) throw new Error(`${res.status}`);
  });
  await check('pin upload, resize and GET /media', async () => {
    const res = await post('/api/pin/upload?board=Smoke&name=dot.png', png, { 'Content-Type': 'image/png' });
    const pin = await res.json();
    if (!pin.image?.endsWith('.jpg')) throw new Error(pin.error || 'not resized');
    await get(`/media/${path.basename(pin.image)}`);
  });
  await check('POST without token is refused', async () => {
    const res = await fetch(`${api.origin}/api/memory`, { method: 'POST', body: '{}' });
    if (res.status !== 403) throw new Error(`${res.status}`);
  });
  await check('foreign origin is refused', async () => {
    const res = await post('/api/memory', '{}', { Origin: 'https://example.com' });
    if (res.status !== 403) throw new Error(`${res.status}`);
  });
  await check('widget pages', async () => {
    if (!widgets) return 'no widget manager';
    for (const w of widgets.list()) await get(`/widgets/${w.id}.html`);
    return `${widgets.list().length} served`;
  });
  await check('mcp', () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(appDir(), 'mcp.mjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true });
    const replies = [];
    let buffer = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('timed out')); }, 20000);
    child.stdout.on('data', (d) => { buffer += d; });
    child.on('error', reject);
    child.on('close', () => {
      clearTimeout(timer);
      try {
        for (const line of buffer.split('\n').filter(Boolean)) replies.push(JSON.parse(line)); // anything else on stdout is a failure
        const by = Object.fromEntries(replies.map((r) => [r.id, r.result]));
        if (!by[1]?.protocolVersion || !by[2]?.tools?.length || by[3]?.isError !== false) throw new Error(`bad replies: ${buffer.slice(0, 300)}`);
        resolve(`${by[2].tools.length} tools, protocol ${by[1].protocolVersion}`);
      } catch (e) { reject(e); }
    });
    child.stdin.end([
      { id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } } },
      { method: 'notifications/initialized' },
      { id: 2, method: 'tools/list' },
      { id: 3, method: 'tools/call', params: { name: 'memory_search', arguments: { query: 'contrast' } } },
    ].map((m) => `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`).join(''));
  }));

  out.ok = Object.values(out.checks).every((v) => !String(v).startsWith('FAIL'));
  const text = JSON.stringify(out, null, 2);
  if (process.env.YAAD_SMOKE_OUT) fs.writeFileSync(process.env.YAAD_SMOKE_OUT, text);
  api.close();
  process.stdout.write(`${text}\n`, () => app.exit(out.ok ? 0 : 1));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => api && openHome());
  app.on('activate', () => api && !smoke && openHome());
  app.on('window-all-closed', () => { /* stays in the tray */ });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); api?.close(); });
  app.whenReady().then(() => {
    if (mac && !smoke && process.argv.includes('--hidden')) app.dock?.hide();
    return start();
  }).catch((e) => {
    log(`start: ${e.stack || e.message}`);
    console.error(e);
    if (!smoke) dialog.showErrorBox('Yaad could not start', e.message);
    app.exit(1);
  });
}
