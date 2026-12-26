// Yaad's main process: the local server, the home window, the tray and the widgets.
import { app, BrowserWindow, Menu, Tray, dialog, globalShortcut, nativeImage, screen, session, shell } from 'electron';
import * as electron from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, dataDir, log, saveConfig, vaultDir } from './engine/paths.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const smoke = process.argv.includes('--smoke');
const mac = process.platform === 'darwin';

if (smoke) {
  // Everything goes into a throwaway home, so a test never touches the real one.
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'yaad-smoke-'));
  Object.assign(process.env, { HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
    YAAD_HOME: path.join(home, '.yaad'), YAAD_VAULT: path.join(home, 'MemoryBase') });
  process.on('exit', () => { try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* still in use */ } });
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.CODEX_HOME;
  delete process.env.XDG_CONFIG_HOME;
  setTimeout(() => { console.log('FAIL: the smoke test took longer than 5 minutes'); app.exit(1); }, 3e5).unref();
}
app.setName('Yaad');
app.enableSandbox();
// Outside macOS the spelling checker would download a dictionary from Google.
if (!mac) app.on('session-created', (s) => { s.setSpellCheckerLanguages([]); s.setSpellCheckerEnabled(false); });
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

/** Links leave for the browser, and only as https. */
function openLink(value) {
  let url;
  try { url = new URL(String(value)); } catch { return; }
  if (url.protocol === 'http:') url.protocol = 'https:';
  if (url.protocol === 'https:') shell.openExternal(url.href).catch((e) => log(`link: ${e.message}`));
}

// ---- every window, ours or the widgets', stays on our own origin
app.on('web-contents-created', (_e, contents) => {
  const outside = openLink;
  const ours = (url) => api && (url === api.origin || url.startsWith(`${api.origin}/`));
  contents.setWindowOpenHandler(({ url }) => { if (!ours(url)) outside(url); return { action: 'deny' }; });
  contents.on('will-navigate', (event, url) => { if (!ours(url)) { event.preventDefault(); outside(url); } });
  contents.on('will-frame-navigate', (event) => { if (!ours(event.url)) event.preventDefault(); });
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
  home = new BrowserWindow({
    ...bounds, minWidth: 420, minHeight: 520, show: false, title: 'Yaad', icon: path.join(here, 'build', 'icon.png'),
    backgroundColor: '#0B0B0A',
    titleBarStyle: mac ? 'hiddenInset' : 'hidden',
    ...(mac ? {} : { titleBarOverlay: { color: '#00000000', symbolColor: '#E9E5DA', height: 36 }, autoHideMenuBar: true }),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false },
  });
  if (max) home.maximize();
  // With no title bar, the top strip of the page is what drags the window.
  home.webContents.on('did-finish-load', () => home.webContents.insertCSS(
    'html::after{content:"";position:fixed;top:0;left:80px;right:150px;height:14px;z-index:2147483647;-webkit-app-region:drag}'));
  home.once('ready-to-show', () => { if (!smoke) home?.show(); });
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
  buildTray();
}

async function pickFolder() {
  const { filePaths, canceled } = await dialog.showOpenDialog(...(home ? [home] : []), { title: 'Where should MemoryBase go?', buttonLabel: 'Move it here', properties: ['openDirectory', 'createDirectory'] });
  return canceled ? null : filePaths[0];
}

function buildTray() {
  if (smoke) return;
  if (!tray) {
    const icon = nativeImage.createFromPath(path.join(here, 'build', mac ? 'tray-mac.png' : 'tray.png')).resize({ width: mac ? 18 : 32 });
    if (mac) icon.setTemplateImage(true); // black shape only, so the menu bar colours it
    tray = new Tray(icon);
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
    { label: 'Open the memory folder', click: () => shell.openPath(vaultDir()) },
    { label: 'Start at login', type: 'checkbox', checked: getLogin(), click: (item) => setLogin(item.checked) },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

async function loadWidgets() {
  if (!fs.existsSync(path.join(here, 'widgets', 'manager.mjs'))) return null;
  try {
    const { createWidgets } = await import('./widgets/manager.mjs');
    const store = { get: config, set: saveConfig, dir: dataDir(), vault: vaultDir() };
    return await createWidgets({ origin: api.origin, config: store, electron, changed: api.changed, openLink });
  } catch (e) {
    log(`widgets: ${e.stack || e.message}`);
    if (smoke) throw e;
    return null;
  }
}

// ---- start
async function start() {
  const { setImageProcessor } = await import('./engine/boards.mjs');
  const { createApi } = await import('./engine/api.mjs');
  setImageProcessor(processImage);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(permission === 'clipboard-sanitized-write'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');
  if (!mac) Menu.setApplicationMenu(null);
  const windowKey = crypto.randomBytes(24).toString('hex');
  api = await createApi({
    widgetsDir: path.join(here, 'widgets'), widgets: () => widgets, port: smoke ? 0 : undefined, windowKey,
    actions: {
      openHome, openVault: () => shell.openPath(vaultDir()), quit: () => setTimeout(() => app.quit(), 100),
      shortcut: () => shortcut, setShortcut, getLogin, setLogin, pickFolder,
    },
  });
  // The server switches bypass on only for a request from the home window, which is marked here on its way out.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [`${api.origin}/api/*`] }, (details, done) => {
    const headers = { ...details.requestHeaders };
    delete headers['X-Yaad-Window'];
    if (home && !home.isDestroyed() && details.webContentsId === home.webContents.id) headers['X-Yaad-Window'] = windowKey;
    done({ requestHeaders: headers });
  });
  widgets = await loadWidgets();
  if (smoke) {
    const { runSmoke } = await import('./smoke.mjs');
    const ok = await runSmoke({ api, widgets, openHome, version: app.getVersion() });
    try { widgets?.destroy?.(); } catch { /* going away */ }
    api.close();
    process.stdout.write('', () => app.exit(ok ? 0 : 1));
    return undefined;
  }

  buildTray();
  try { globalShortcut.register(shortcut, toggleTeach); } catch (e) { log(`shortcut: ${e.message}`); }
  if (mac && app.isPackaged && !app.isInApplicationsFolder()) {
    const { response } = await dialog.showMessageBox({ message: 'Move Yaad to Applications?', detail: 'Claude and Codex look for it there. Otherwise the connection can break.', buttons: ['Move', 'Not now'], defaultId: 0, cancelId: 1 });
    if (response === 0) { try { if (app.moveToApplicationsFolder()) return; } catch (e) { log(`move: ${e.message}`); } }
  }
  if (app.isPackaged) {
    try { (await import('./connect.mjs')).refresh(log); } catch (e) { log(`refresh: ${e.message}`); }
  }
  const quietly = process.argv.includes('--hidden') || (mac && app.getLoginItemSettings().wasOpenedAtLogin);
  if (!quietly || !config().setupDone) openHome();

  const catchUp = async () => {
    try {
      (await import('./engine/sessions.mjs')).sweep();
      await (await import('./engine/sources.mjs')).sync({ hours: 6 });
    } catch (e) { log(`catch up: ${e.message}`); }
  };
  setTimeout(catchUp, 3000);
  setInterval(catchUp, 6 * 36e5);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => api && !smoke && openHome());
  app.on('activate', () => api && !smoke && openHome());
  app.on('window-all-closed', () => { /* stays in the tray */ });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); try { widgets?.destroy?.(); } catch (e) { log(`widgets: ${e.message}`); } api?.close(); });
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
