// The local HTTP API and the static files the windows load. 127.0.0.1 only.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { config, dataDir, log, readJson, resource, saveConfig, vaultDir, writeAtomic } from './paths.mjs';
import { addMemory, ensureVault, memories, publicMemory, retireMemory, setProfileName, updateMemory, walk } from './notes.mjs';
import { moveVault } from './move.mjs';
import { search } from './search.mjs';
import { addPin, boards, mediaDir, processPending, removePin, updatePin } from './boards.mjs';
import { connect, disconnect, sources, sync } from './sources.mjs';
import * as links from '../connect.mjs';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

const PICTURES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const merge = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!['__proto__', 'constructor', 'prototype'].includes(k)) out[k] = isObject(v) && isObject(out[k]) ? merge(out[k], v) : v;
  return out;
};
const daily = (list, offset = 0) => (list.length ? list[(Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) + offset) % list.length] : null);

export function data() {
  const mem = memories().map(publicMemory);
  const cfg = config();
  const all = boards();
  return { name: cfg.name || cfg.settings?.name || '', settings: cfg.settings || {}, memories: mem, boards: all,
    sources: sources().map((s) => ({ ...s, count: s.pins })),
    stats: { memories: mem.length, pins: all.reduce((n, b) => n + b.pins.length, 0), sessions: walk(path.join(vaultDir(), 'Sessions')).length } };
}

function today() {
  const mem = memories().map(publicMemory).sort((a, b) => a.id.localeCompare(b.id));
  const own = mem.filter((m) => m.by !== 'husband');
  const all = boards();
  const pins = all.flatMap((b) => b.pins.filter((p) => p.src).map((p) => ({ ...p, board: b.board })));
  const board = daily(all.filter((b) => b.pins.some((p) => p.palette.length || p.tone !== '#8a8580')), 1);
  const palette = [];
  const far = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) > 60;
  for (const hex of board ? board.pins.flatMap((p) => [p.tone, ...p.palette]) : []) {
    if (palette.length < 5 && /^#[0-9a-f]{6}$/i.test(hex) && hex !== '#8a8580' && palette.every((o) => far(o, hex))) palette.push(hex);
  }
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  return { memory: daily(own.length ? own : mem), pin: daily(pins), palette,
    learned: own.filter((m) => m.created >= week).sort((a, b) => b.created.localeCompare(a.created)).slice(0, 20),
    husband: daily(readJson(path.join(resource('kit'), 'husband.json'), [])) || '' };
}

function sameKey(given, key) {
  const a = Buffer.from(String(given || '')), b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** `actions` come from the Electron main process; `widgets` is the widget manager, when there is one. */
export async function createApi({ widgetsDir, actions = {}, widgets = () => null, port, windowKey = '' } = {}) {
  ensureVault();
  const token = crypto.randomBytes(24).toString('hex');
  const listeners = new Set();
  let base = 0;

  const changed = () => { for (const res of listeners) res.write('event: changed\ndata: {}\n\n'); };
  let timer, watcher;
  const watch = () => {
    watcher?.close();
    try {
      watcher = fs.watch(vaultDir(), { recursive: true }, (_e, file) => {
        if (file && /\.tmp$/.test(file)) return;
        clearTimeout(timer);
        timer = setTimeout(() => { try { processPending(); } catch (e) { log(`resize: ${e.message}`); } changed(); }, 400);
      });
      watcher.on('error', (e) => log(`watch: ${e.message}`));
    } catch (e) { log(`watch: ${e.message}`); }
  };

  const setup = (extra = {}) => ({
    firstRun: !config().setupDone, platform: process.platform, name: config().name || '', clients: links.clients(), bypass: links.bypass(), saving: links.savingState(), vault: vaultDir(),
    skills: links.skills(), login: actions.getLogin?.() ?? false, shortcut: actions.shortcut?.() ?? 'CommandOrControl+Shift+Y', ...extra,
  });

  const posts = {
    '/api/settings': (b) => {
      const settings = merge(config().settings || {}, b);
      saveConfig({ settings });
      if (typeof b.name === 'string' && b.name.trim()) rename(b.name);
      return settings;
    },
    '/api/memory': (b) => publicMemory(addMemory({ text: b.text, type: b.type, title: b.title, by: 'you' })),
    '/api/memory/update': (b) => updateMemory(String(b.id), { text: String(b.text || '') }) || missing('memory'),
    '/api/memory/forget': (b) => (retireMemory(String(b.id), 'removed in the app') ? { ok: true } : missing('memory')),
    '/api/pin': (b) => {
      if (!/^https?:\/\//i.test(b.url || '')) throw new Error('A pin needs an http or https link.');
      return addPin({ url: b.url, board: b.board, note: b.note });
    },
    '/api/pin/move': (b) => updatePin(String(b.id), { board: String(b.board || '') }) || missing('pin'),
    '/api/pin/remove': (b) => (removePin(String(b.id)) ? { ok: true } : missing('pin')),
    '/api/connect': (b) => connect(b.url, b.board),
    '/api/disconnect': (b) => (disconnect(String(b.id)) ? { ok: true } : missing('source')),
    '/api/sync': async () => ({ results: await sync(), sources: sources() }),
    '/api/setup/name': (b) => { rename(b.name); return setup(); },
    '/api/setup/connect': (b) => { links.setClient(String(b.client), b.on); return setup(); },
    '/api/setup/saving': async (b) => { const r = await links.setSaving(b.on); return setup({ note: r.note }); },
    '/api/setup/skills': (b) => { if (typeof b.on !== 'boolean') throw new Error('on must be true or false'); const notes = links.setSkills(b.on); return setup({ notes }); },
    '/api/setup/bypass': (b, req) => {
      // Only a click in the app's own window carries this. A program that read the page token does not have it.
      if (b.on !== false && !(windowKey && sameKey(req.headers['x-yaad-window'], windowKey))) throw Object.assign(new Error('Bypass can only be switched on in the Yaad window.'), { status: 403 });
      const r = links.setBypass(b.on, b.understood); return setup({ note: r.note });
    },
    '/api/setup/done': () => { saveConfig({ setupDone: true }); return setup(); },
    '/api/widgets': async (b) => {
      const w = widgets();
      if (!w) throw new Error('Widgets are not available in this build.');
      const { id, ...patch } = b;
      await w.set(String(id), patch);
      return w.list();
    },
    '/api/app': async (b) => {
      if (b.action === 'move-vault') {
        const to = await actions.pickFolder?.();
        if (to) { moveVault(to); watch(); changed(); }
        return setup();
      }
      const run = actions[{ 'open-home': 'openHome', 'open-vault': 'openVault', quit: 'quit', shortcut: 'setShortcut', login: 'setLogin' }[b.action]];
      if (!run) throw new Error('That action is not available here.');
      await run(b.value);
      return setup();
    },
  };
  function rename(name) {
    name = String(name || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
    if (!name) throw new Error('A name, please.');
    setProfileName(config().name, name);
    saveConfig({ name });
  }
  function missing(what) { throw Object.assign(new Error(`No such ${what}.`), { status: 404 }); }

  const gets = {
    '/api/ping': () => ({ app: 'yaad' }),
    '/api/data': data,
    '/api/search': (q) => ({ results: search(q.get('q') || '', { k: 14 }).map(({ id, kind, title, text }) => ({ id, kind, title, text: text.replace(/^### .*$|^> \[.*$/gm, '').replace(/[#*`>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260) })) }),
    '/api/setup': () => setup(),
    '/api/widgets': () => widgets()?.list() ?? [],
    '/api/today': today,
  };

  const send = (res, code, body, type, extra = {}) => {
    res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...extra });
    res.end(body);
  };
  const json = (res, value, code = 200) => send(res, code, JSON.stringify(value), MIME['.json']);

  function page(res, html) {
    const meta = `<meta name="home-token" content="${token}">`;
    html = /<meta\s+name=["']home-token["'][^>]*>/i.test(html) ? html.replace(/<meta\s+name=["']home-token["'][^>]*>/i, meta) : html.replace(/<head[^>]*>/i, (m) => `${m}\n${meta}`);
    // Inline scripts in our own pages are allowed by hash, so nothing injected can run.
    const hashes = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`);
    const csp = `default-src 'self'; script-src 'self' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
    send(res, 200, html.replace(/\r\n?/g, '\n'), MIME['.html'], { 'Content-Security-Policy': csp });
  }

  function staticFile(res, pathname) {
    const inWidgets = pathname.startsWith('/widgets/') && widgetsDir;
    let rel = pathname === '/' ? 'index.html' : pathname.slice(inWidgets ? 9 : 1);
    let root = inWidgets ? widgetsDir : resource('home');
    if (!inWidgets && /^lib\/(flora|grow)\.js$/.test(rel)) { root = resource('docs'); rel = rel.slice(4); }
    const file = path.resolve(root, rel);
    if (!file.startsWith(path.resolve(root) + path.sep) || rel.split(/[\\/]/).some((p) => p.startsWith('.'))) return send(res, 404, 'Not found', 'text/plain');
    let body;
    try {
      if (!fs.realpathSync(file).startsWith(fs.realpathSync(root) + path.sep)) throw new Error('outside');
      body = fs.readFileSync(file);
    } catch { return send(res, 404, 'Not found', 'text/plain'); }
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html') return page(res, body.toString('utf8'));
    send(res, 200, body, MIME[ext] || 'application/octet-stream');
  }

  const readBody = (req, limit) => new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('That is too large.'), { status: 413 })); req.resume(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

  async function route(req, res) {
    const hosts = [`127.0.0.1:${base}`, `localhost:${base}`];
    if (!hosts.includes(req.headers.host)) return send(res, 403, 'Forbidden', 'text/plain');
    if (req.headers.origin && !hosts.some((h) => req.headers.origin === `http://${h}`)) return send(res, 403, 'Forbidden', 'text/plain');
    const url = new URL(req.url, `http://${req.headers.host}`);
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request', 'text/plain'); }

    if (req.method === 'POST') {
      if (!sameKey(req.headers['x-home-token'], token)) return json(res, { error: 'Reload this window and try again.' }, 403);
      if (pathname === '/api/pin/upload') {
        const bytes = await readBody(req, 25e6);
        const name = (url.searchParams.get('name') || '').replace(/\.\w+$/, '');
        return json(res, await addPin({ bytes, board: url.searchParams.get('board') || undefined, title: name || 'Dropped image' }));
      }
      const handler = Object.hasOwn(posts, pathname) ? posts[pathname] : null;
      if (!handler) return json(res, { error: 'No such route.' }, 404);
      const raw = (await readBody(req, 1e6)).toString('utf8').trim();
      let body = {};
      try { if (raw) body = JSON.parse(raw); } catch { throw new Error('Expected a JSON object.'); }
      if (!isObject(body)) throw new Error('Expected a JSON object.');
      const out = await handler(body, req);
      json(res, out);
      if (!pathname.startsWith('/api/app')) changed();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    if (pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 3000\n\n');
      listeners.add(res);
      req.on('close', () => listeners.delete(res));
      return;
    }
    if (Object.hasOwn(gets, pathname)) return json(res, await gets[pathname](url.searchParams));
    if (pathname.startsWith('/media/')) {
      const file = path.join(mediaDir(), path.basename(pathname));
      const type = MIME[path.extname(file).toLowerCase()];
      if (!PICTURES.includes(type) || !fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return send(res, 404, 'Not found', 'text/plain');
      return send(res, 200, fs.readFileSync(file), type, { 'Cache-Control': 'private, max-age=86400' });
    }
    staticFile(res, pathname);
  }

  const server = http.createServer((req, res) => route(req, res).catch((e) => {
    log(`${req.method} ${req.url}: ${e.message}`);
    if (res.headersSent) res.end();
    else json(res, { error: e.message }, e.status || 400);
  }));

  let want = port ?? (config().port || 7863);
  for (let i = 0; ; i++) {
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen({ port: want, host: '127.0.0.1', exclusive: true }, () => { server.off('error', reject); resolve(); });
      });
      break;
    } catch (e) {
      if (i > 40 || (e.code !== 'EADDRINUSE' && e.code !== 'EACCES')) throw e;
      want = i > 30 ? 0 : want + 1;
    }
  }
  base = server.address().port;
  const info = path.join(dataDir(), 'app.json');
  writeAtomic(info, JSON.stringify({ port: base, pid: process.pid }));
  watch();
  try { processPending(); } catch (e) { log(`resize: ${e.message}`); }

  return {
    port: base, token, origin: `http://127.0.0.1:${base}`, changed,
    close() {
      clearTimeout(timer);
      watcher?.close();
      for (const res of listeners) res.end();
      server.close();
      server.closeAllConnections();
      fs.rmSync(info, { force: true });
    },
  };
}
