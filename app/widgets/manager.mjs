// manager.mjs: the widgets' windows. One small transparent window each, remembered in config under `widgets`.
// Everything is in DIP (screen points), so a saved place means the same thing on a scaled display.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAD, SIZES, WIDGETS, byId, defaults } from './catalog.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const mac = process.platform === 'darwin', win = process.platform === 'win32';
const GAP = 14, KEEP = 60;                       // KEEP: how much of a widget must stay on a screen
const clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(a, v));

export async function createWidgets({ origin, config, electron, changed = () => {}, openLink }) {
  const { BrowserWindow, Menu, ipcMain, powerMonitor, screen, shell } = electron;
  const wins = new Map();                        // id -> { win, spec, drag, bin, awake, shown }
  const saved = (id) => { const all = config.get().widgets, one = all && typeof all === 'object' ? all[id] : null; return one && typeof one === 'object' ? one : {}; };
  const save = (id, patch) => config.set({ widgets: { ...(config.get().widgets || {}), [id]: { ...saved(id), ...patch } } });

  // ---- what is allowed to be stored and shown
  const cleanSettings = (spec, given) => {
    const out = {};
    for (const s of spec.settings) {
      if (!given || !Object.hasOwn(given, s.key)) continue;
      const v = String(given[s.key] ?? '').slice(0, 200);
      if (s.values && !s.values.some(([k]) => k === v)) continue;
      out[s.key] = v;
    }
    return out;
  };
  const state = (spec) => {
    const s = saved(spec.id);
    return { size: spec.body[s.size] ? s.size : spec.size, onTop: typeof s.onTop === 'boolean' ? s.onTop : !!spec.onTop, settings: { ...defaults(spec), ...cleanSettings(spec, s.settings) } };
  };
  const sizeOf = (spec, size) => ({ width: spec.body[size][0] + PAD * 2, height: spec.body[size][1] + PAD * 2 });
  const need = (id) => { const spec = byId(String(id)); if (!spec) throw new Error('There is no widget with that name.'); return spec; };
  const isOpen = (id) => { const w = wins.get(id); return !!w && !w.win.isDestroyed() && w.shown; };

  // ---- places
  const inside = (b, area) => ({ ...b, x: Math.round(clamp(b.x, area.x - PAD, area.x + area.width - b.width + PAD)), y: Math.round(clamp(b.y, area.y - PAD, area.y + area.height - b.height + PAD)) });
  /** Down the right-hand side, then the next column over, skipping whatever is already lying there. */
  function freeSpot({ width, height }, area) {
    const w = width - PAD * 2, h = height - PAD * 2;
    const taken = [...wins.values()].filter((o) => o.shown && !o.win.isDestroyed() && !o.spec.summoned).map((o) => o.win.getBounds());
    for (let x = area.x + area.width - w - 28; x > area.x + 20; x -= 40) {
      for (let y = area.y + 34; y + h < area.y + area.height - 16; y += 24) {
        if (taken.every((t) => x + w + GAP < t.x + PAD || x > t.x + t.width - PAD + GAP || y + h + GAP < t.y + PAD || y > t.y + t.height - PAD + GAP)) return { x: x - PAD, y: y - PAD, width, height };
      }
    }
    return { x: area.x + area.width - width - Math.round(Math.random() * 120), y: area.y + Math.round(Math.random() * 120), width, height };
  }
  function place(spec, size) {
    const dims = sizeOf(spec, size);
    if (spec.summoned) {
      const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
      return inside({ ...dims, x: a.x + (a.width - dims.width) / 2, y: a.y + (a.height - dims.height) * 0.3 }, a);
    }
    const at = saved(spec.id).at;
    if (at && [at.dx, at.dy].every(Number.isFinite)) {
      const same = screen.getAllDisplays().find((d) => String(d.id) === String(at.display));
      if (same) return inside({ ...dims, x: same.workArea.x + at.dx, y: same.workArea.y + at.dy }, same.workArea);
    }
    return freeSpot(dims, screen.getPrimaryDisplay().workArea);
  }
  function remember(entry) {
    if (entry.spec.summoned || entry.win.isDestroyed()) return;
    const b = entry.win.getBounds();
    const d = screen.getDisplayMatching(b);
    save(entry.spec.id, { at: { display: String(d.id), dx: b.x - d.workArea.x, dy: b.y - d.workArea.y } });
  }
  // Width and height go along on every move: on Windows at 125% or 150% a bare setPosition makes the window grow a little each time.
  const move = (entry, b) => { if (!entry.win.isDestroyed()) entry.win.setBounds({ x: Math.round(b.x), y: Math.round(b.y), ...sizeOf(entry.spec, state(entry.spec).size) }); };

  // ---- dragging: the page says when, the cursor says where
  function drag(entry, on) {
    clearInterval(entry.drag);
    entry.drag = null;
    if (!on) return remember(entry);
    const c0 = screen.getCursorScreenPoint(), b0 = entry.win.getBounds();
    let last = '';
    entry.drag = setInterval(() => {
      if (entry.win.isDestroyed()) return clearInterval(entry.drag);
      const c = screen.getCursorScreenPoint(), key = `${c.x},${c.y}`;
      if (key === last) return;
      last = key;
      const a = screen.getDisplayNearestPoint(c).workArea;
      move(entry, { x: clamp(b0.x + c.x - c0.x, a.x - b0.width + PAD + KEEP, a.x + a.width - PAD - KEEP), y: clamp(b0.y + c.y - c0.y, a.y - PAD, a.y + a.height - PAD - KEEP) });
    }, 12);
  }
  function nudge(entry, [dx, dy]) {
    const b = entry.win.getBounds();
    move(entry, inside({ ...b, x: b.x + clamp(dx, -50, 50), y: b.y + clamp(dy, -50, 50) }, screen.getDisplayMatching(b).workArea));
    remember(entry);
  }

  // ---- windows
  const send = (entry, what, value) => { if (entry && !entry.win.isDestroyed() && !entry.win.webContents.isDestroyed()) entry.win.webContents.send('yaad-widget', what, value); };
  const power = () => { try { return !!powerMonitor.onBatteryPower; } catch { return false; } };
  let awake = true;
  const full = (spec) => ({ ...state(spec), battery: power(), awake });
  const setTop = (entry, on) => { if (on) entry.win.setAlwaysOnTop(true, 'floating'); else entry.win.setAlwaysOnTop(false); };

  function create(spec) {
    const { size, onTop } = state(spec);
    const win_ = new BrowserWindow({
      ...place(spec, size), show: false, title: `Yaad: ${spec.name}`, icon: path.join(here, '..', 'build', 'icon.png'),
      frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, roundedCorners: false, thickFrame: false,
      resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: onTop, acceptFirstMouse: true,
      ...(mac && spec.summoned ? { type: 'panel' } : {}),   // opens over full-screen apps and gives the focus back afterwards
      webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: !!spec.summoned, backgroundThrottling: true, devTools: false },
    });
    const entry = { win: win_, spec, drag: null, bin: null, shown: false, broken: 0 };
    wins.set(spec.id, entry);
    win_.setMenu?.(null);
    if (mac) { win_.setHiddenInMissionControl?.(true); win_.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: !!spec.summoned, skipTransformProcessType: true }); }
    // Windows paints a grey title strip over a transparent window when it gains or loses focus, unless it is told again that it is clear.
    if (win) for (const e of ['focus', 'blur']) win_.on(e, () => { if (!win_.isDestroyed()) win_.setBackgroundColor('#00000000'); });
    win_.webContents.on('did-start-loading', () => { if (!win_.isDestroyed()) win_.setIgnoreMouseEvents(false); });
    win_.webContents.on('render-process-gone', (_e, d) => {
      clearInterval(entry.drag);
      if (d.reason !== 'clean-exit' && entry.broken++ < 3 && !win_.isDestroyed()) setTimeout(() => { if (!win_.isDestroyed()) win_.reload(); }, 1000 * entry.broken);
    });
    win_.on('close', () => { if (entry.shown && !quitting) { entry.shown = false; save(spec.id, { open: false }); changed(); } });
    win_.on('closed', () => { clearInterval(entry.drag); clearTimeout(entry.bin); if (wins.get(spec.id) === entry) wins.delete(spec.id); });
    entry.ready = win_.loadURL(`${origin}/widgets/${spec.id}.html`).catch((e) => { if (!win_.isDestroyed() && e.code !== 'ERR_ABORTED') setTimeout(() => { if (!win_.isDestroyed()) win_.reload(); }, 3000); });
    return entry;
  }

  function open(id, { quiet = false } = {}) {
    const spec = need(id);
    let entry = wins.get(spec.id);
    if (!entry || entry.win.isDestroyed()) entry = create(spec);
    clearTimeout(entry.bin);
    const was = entry.shown;
    entry.shown = true;
    if (spec.summoned) {
      if (!was) entry.win.setBounds(place(spec, state(spec).size));
      entry.win.show();
      entry.win.focus();
      entry.win.webContents.focus();
      entry.ready.then(() => send(entry, 'summoned'));
    } else if (!was) {
      entry.win.showInactive();                 // never takes the keyboard away from what she is doing
      setTop(entry, state(spec).onTop);
      if (!saved(spec.id).at) remember(entry);
    }
    if (!was && !spec.summoned) save(spec.id, { open: true });
    if (!was && !quiet) changed();
  }
  function close(id) {
    const spec = need(id), entry = wins.get(spec.id);
    if (!entry || entry.win.isDestroyed()) return;
    const was = entry.shown;
    entry.shown = false;
    clearInterval(entry.drag);
    if (spec.summoned) {                        // hidden for a while so the shortcut feels instant, then let go
      entry.win.hide();
      clearTimeout(entry.bin);
      entry.bin = setTimeout(() => { if (!entry.shown && !entry.win.isDestroyed()) entry.win.destroy(); }, 3 * 60e3);
    } else {
      save(spec.id, { open: false });
      entry.win.destroy();
    }
    if (was) changed();
  }
  function toggle(id) {
    const spec = need(id), entry = wins.get(spec.id);
    if (isOpen(spec.id) && (!spec.summoned || entry.win.isFocused())) close(spec.id);
    else open(spec.id);
  }

  function apply(spec, patch) {
    const entry = wins.get(spec.id), before = state(spec);
    if ('size' in patch && !spec.body[patch.size]) throw new Error('That widget does not come in that size.');
    const next = {};
    if ('size' in patch) next.size = String(patch.size);
    if ('onTop' in patch) next.onTop = patch.onTop === true;
    if (patch.settings && typeof patch.settings === 'object') next.settings = { ...before.settings, ...cleanSettings(spec, patch.settings) };
    if (Object.keys(next).length) save(spec.id, next);
    if (entry && !entry.win.isDestroyed()) {
      if (next.size && next.size !== before.size) {
        const b = entry.win.getBounds(), d = sizeOf(spec, next.size), a = screen.getDisplayMatching(b).workArea;
        // grow from whichever side of the screen it sits on, so it does not run off the edge
        const right = b.x + b.width / 2 > a.x + a.width / 2, low = b.y + b.height / 2 > a.y + a.height * 0.6;
        entry.win.setBounds(inside({ ...d, x: right ? b.x + b.width - d.width : b.x, y: low ? b.y + b.height - d.height : b.y }, a));
        remember(entry);
      }
      if ('onTop' in next) setTop(entry, next.onTop);
      send(entry, 'state', full(spec));
    }
  }
  async function set(id, patch = {}) {
    const spec = need(id);
    if (!patch || typeof patch !== 'object') throw new Error('Nothing to change.');
    apply(spec, patch);
    if ('open' in patch) (patch.open === true ? open : close)(spec.id);
  }
  const list = () => WIDGETS.map((spec) => ({ id: spec.id, name: spec.name, line: spec.line, open: isOpen(spec.id), sizes: SIZES.filter(([k]) => spec.body[k]), ...state(spec) }));

  // ---- the right-click menu
  function popup(entry, info) {
    const { spec } = entry, now = state(spec), change = (patch) => { apply(spec, patch); changed(); };
    const text = (v) => String(v ?? '').slice(0, 80).replace(/&/g, '&&'), pairs = (v) => (Array.isArray(v) ? v.filter(Array.isArray).slice(0, 60) : []);
    const items = [
      ...pairs(info?.extras).map(([key, label]) => ({ label: text(label), click: () => send(entry, 'extra', String(key)) })),
      { type: 'separator' },
      ...spec.settings.map((s) => {
        const values = s.values || pairs(info?.values?.[s.key]);
        return { label: s.label, enabled: values.length > 0, submenu: values.map(([v, label]) => ({ label: text(label), type: 'radio', checked: String(v) === now.settings[s.key], click: () => change({ settings: { [s.key]: String(v) } }) })) };
      }),
      { type: 'separator' },
      { label: 'Size', submenu: SIZES.filter(([k]) => spec.body[k]).map(([k, label]) => ({ label, type: 'radio', checked: k === now.size, click: () => change({ size: k }) })) },
      { label: 'Keep on top', type: 'checkbox', checked: now.onTop, click: (item) => change({ onTop: item.checked }) },
      { type: 'separator' },
      { label: spec.closeLabel || 'Close', click: () => close(spec.id) },
    ];
    const at = Number.isFinite(info?.x) && Number.isFinite(info?.y) ? { x: Math.round(info.x), y: Math.round(info.y) } : {};
    Menu.buildFromTemplate(items).popup({ window: entry.win, ...at });
  }

  // ---- messages from the pages. Only our own windows, only our own address.
  const from = (event) => {
    const entry = [...wins.values()].find((e) => !e.win.isDestroyed() && e.win.webContents === event.sender);
    const frame = event.senderFrame;
    return entry && frame && frame === event.sender.mainFrame && frame.url.startsWith(`${origin}/widgets/`) ? entry : null;
  };
  const onMessage = (event, what, value) => {
    const entry = from(event);
    if (!entry) return;
    const { spec, win: w } = entry;
    try {
      if (what === 'drag') drag(entry, value === true);
      else if (what === 'nudge') { if (Array.isArray(value) && value.every(Number.isFinite)) nudge(entry, value); }
      else if (what === 'menu') popup(entry, value);
      // Linux cannot forward the mouse through a window, so there the clear margin simply stays solid.
      else if (what === 'through') { if (mac || win) w.setIgnoreMouseEvents(value === true, { forward: true }); }
      else if (what === 'size') { apply(spec, { size: value }); changed(); }
      else if (what === 'top') { apply(spec, { onTop: value }); changed(); }
      else if (what === 'settings') { apply(spec, { settings: value }); changed(); }
      else if (what === 'open') { if (/^https?:\/\//i.test(String(value))) (openLink || shell.openExternal)(String(value)); }
      else if (what === 'close') close(spec.id);
    } catch { /* a page asked for something that does not exist */ }
  };
  ipcMain.on('yaad-widget', onMessage);
  ipcMain.handle('yaad-widget:hello', (event) => { const entry = from(event); return entry ? full(entry.spec) : {}; });

  // ---- one ear on the vault for all of them (see the note in lib/yaad.js)
  const ear = new AbortController();
  (async () => {
    while (!ear.signal.aborted) {
      try {
        const res = await fetch(`${origin}/api/events`, { signal: ear.signal }), words = new TextDecoder();
        let text = '';
        for await (const chunk of res.body) {
          text += words.decode(chunk, { stream: true });
          if (text.includes('event: changed')) for (const e of wins.values()) send(e, 'changed');
          text = text.slice(text.lastIndexOf('\n') + 1);
        }
      } catch { /* closing, or the server is restarting */ }
      if (!ear.signal.aborted) await new Promise((go) => setTimeout(go, 3000));
    }
  })();

  // ---- screens come and go. A widget whose screen is unplugged visits the main one and goes home when the screen is back.
  let reseatTimer;
  const reseat = () => {
    clearTimeout(reseatTimer);
    reseatTimer = setTimeout(() => {
      for (const e of wins.values()) if (e.shown && !e.drag && !e.spec.summoned && !e.win.isDestroyed()) {
        const b = place(e.spec, state(e.spec).size), at = saved(e.spec.id).at, home = at && screen.getAllDisplays().some((d) => String(d.id) === String(at.display));
        const here_ = e.win.getBounds(), seen = screen.getAllDisplays().some(({ workArea: a }) => here_.x + here_.width - PAD - KEEP > a.x && here_.x + PAD + KEEP < a.x + a.width && here_.y + PAD >= a.y && here_.y + PAD + KEEP < a.y + a.height);
        if (home || !seen) move(e, b);
      }
    }, 600);
  };
  const tell = () => { for (const e of wins.values()) send(e, 'state', full(e.spec)); };
  const sleep = () => { awake = false; tell(); }, wake = () => { awake = true; tell(); reseat(); };
  const listeners = [
    ...['display-added', 'display-removed', 'display-metrics-changed'].map((n) => [screen, n, reseat]),
    [powerMonitor, 'suspend', sleep], [powerMonitor, 'lock-screen', sleep], [powerMonitor, 'resume', wake], [powerMonitor, 'unlock-screen', wake],
    [powerMonitor, 'on-ac', tell], [powerMonitor, 'on-battery', tell],
  ];
  for (const [emitter, name, fn] of listeners) emitter.on(name, fn);

  let quitting = false, gone = false;
  function destroy() {
    if (gone) return;
    gone = quitting = true;
    clearTimeout(reseatTimer);
    ear.abort();
    for (const [emitter, name, fn] of listeners) emitter.removeListener(name, fn);
    ipcMain.removeListener('yaad-widget', onMessage);
    ipcMain.removeHandler('yaad-widget:hello');
    for (const e of [...wins.values()]) { clearInterval(e.drag); clearTimeout(e.bin); if (!e.win.isDestroyed()) e.win.destroy(); }
    wins.clear();
  }
  // Quitting closes the windows, which must not be written down as "she closed them".
  electron.app?.on('before-quit', () => { quitting = true; });

  for (const spec of WIDGETS) if (!spec.summoned && saved(spec.id).open === true) { try { open(spec.id, { quiet: true }); } catch { /* one bad entry must not stop the rest */ } }
  return { list, set, open, close, toggle, destroy };
}
