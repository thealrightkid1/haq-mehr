// Connected inspiration boards: Pinterest, Are.na, any feed, an Eagle library or a folder of images.
import fs from 'node:fs';
import path from 'node:path';
import { home, log, readJson, writeAtomic } from './paths.mjs';
import { ensureVault, sha } from './notes.mjs';
import { addPin, allPins, boardName, boardsDir, cacheImage, savePin } from './boards.mjs';
import { FetchError, safeFetch } from './net.mjs';

const EXT = /\.(jpe?g|png|gif|webp)$/i;
const PINTEREST = /(^|\.)pinterest\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/i;
const PRIVATE_PINTEREST = 'Pinterest would not show that board. It is probably private or the link is wrong. Make the board public, or save the images into a folder and connect the folder.';
const limit = () => Number(process.env.YAAD_SYNC_LIMIT) || 60;

const stateFile = () => path.join(boardsDir(), '_sources.json');
const load = () => [].concat(readJson(stateFile(), [])).filter((s) => s && typeof s.id === 'string' && typeof s.url === 'string');
const save = (list) => writeAtomic(stateFile(), JSON.stringify(list, null, 1));

export function sources() {
  const counts = {};
  for (const { meta } of allPins()) if (meta.source) counts[meta.source] = (counts[meta.source] || 0) + 1;
  return load().map(({ seen, ...s }) => ({ ...s, pins: counts[s.id] || 0 }));
}

async function detect(input) {
  const raw = String(input || '').trim().replace(/^["']|["']$/g, '');
  if (!raw) throw new Error('Paste a link or a folder path.');
  if (/^[\\/]{2}/.test(raw)) throw new Error('Only folders on this computer can be connected.');
  if (!/^https?:\/\//i.test(raw)) {
    const dir = path.resolve(raw.replace(/^~(?=[\\/]|$)/, home()));
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      const eagle = /\.library$/i.test(dir) || fs.existsSync(path.join(dir, 'metadata.json')) && fs.existsSync(path.join(dir, 'images'));
      return { kind: eagle ? 'eagle' : 'folder', url: dir, name: path.basename(dir).replace(/\.library$/i, '') };
    }
    if (!/^[\w-]+(\.[\w-]+)+(\/|$)/.test(raw)) throw new Error('That folder does not exist, and it is not a web link either.');
    return detect(`https://${raw}`);
  }
  let url = new URL(raw);
  if (url.hostname === 'pin.it') url = new URL((await safeFetch(url.href)).url);
  const parts = url.pathname.split('/').filter(Boolean);
  if (PINTEREST.test(url.hostname)) {
    const [user, slug] = parts;
    if (user === 'pin') return { kind: 'page', url: url.href };
    if (!user || ['search', 'ideas', 'today'].includes(user)) throw new Error('Open one of your boards on Pinterest and paste that link.');
    const board = slug && !slug.startsWith('_') && !slug.endsWith('.rss') ? slug : null;
    return { kind: 'pinterest', name: board || user, url: `https://www.pinterest.com/${user}/`,
      feed: `https://www.pinterest.com/${user}/${board ? `${board}.rss` : 'feed.rss'}` };
  }
  if (/(^|\.)are\.na$/i.test(url.hostname) && parts.length >= 2) {
    const slug = parts.at(-1);
    return { kind: 'arena', name: slug.replace(/-/g, ' '), url: url.href, feed: `https://api.are.na/v2/channels/${encodeURIComponent(slug)}/contents` };
  }
  if (/\.tumblr\.com$/i.test(url.hostname) && !parts.length) url = new URL('/rss', url);
  const res = await safeFetch(url.href, { limit: 6e6 });
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?<(rss|feed|rdf:RDF)\b/i.test(res.body.toString('utf8', 0, 2000))) {
    return { kind: 'feed', name: url.hostname.replace(/^www\./, ''), url: url.href, feed: url.href };
  }
  return { kind: 'page', url: url.href };
}

const xmlText = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))).replace(/&amp;/g, '&');

/** Cut out each item by hand: a broken or hostile feed must not make this slow. */
function items(xml) {
  const out = [];
  const open = /<(item|entry)\b/g;
  for (let m; out.length < 1000 && (m = open.exec(xml));) {
    const end = xml.indexOf(`</${m[1]}>`, m.index);
    if (end < 0) break;
    if (end - m.index < 2e5) out.push(xml.slice(m.index, end + m[1].length + 3));
    open.lastIndex = end;
  }
  return out;
}

export function parseFeed(xml, base) {
  return items(xml).map((item) => {
    const tag = (n) => xmlText(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`, 'i').exec(item)?.[1]).trim();
    const decoded = xmlText(item);
    const link = tag('link') || /<link\b[^>]*?href=["']([^"']+)/i.exec(decoded)?.[1];
    const image = /<(?:media:content|media:thumbnail|enclosure)\b[^>]*?url=["']([^"']+\.(?:jpe?g|png|gif|webp)[^"']*)/i.exec(decoded)?.[1] ||
      /<img\b[^>]*?src=["']([^"']+)/i.exec(decoded)?.[1];
    if (!image) return null;
    const abs = (u) => { try { return new URL(u, base).href; } catch { return null; } };
    return { sid: tag('guid') || tag('id') || link || image, image: abs(image), link: abs(link || image), title: tag('title').replace(/<[^>]+>/g, '') };
  }).filter((i) => i?.image);
}

async function webItems(src, want, seen) {
  if (src.kind === 'arena') {
    const out = [];
    for (let page = 1; page <= 10 && out.length < want; page++) {
      const res = await safeFetch(`${src.feed}?per=100&page=${page}&direction=desc&sort=position`);
      const list = JSON.parse(res.body.toString('utf8')).contents || [];
      for (const c of list) {
        const image = c.image?.large?.url || c.image?.display?.url;
        if (image && !seen.has(String(c.id))) out.push({ sid: String(c.id), image, link: c.source?.url || `https://www.are.na/block/${c.id}`, title: c.title || c.generated_title || '', note: c.description || '' });
      }
      if (list.length < 100) break;
    }
    return out.slice(0, want);
  }
  let res;
  try { res = await safeFetch(src.feed, { limit: 6e6 }); }
  catch (e) {
    if (src.kind === 'pinterest' && e.status) throw new FetchError(PRIVATE_PINTEREST);
    throw e;
  }
  const xml = res.body.toString('utf8');
  if (src.kind === 'pinterest' && !/<rss|<feed/.test(xml.slice(0, 2000))) throw new FetchError(PRIVATE_PINTEREST);
  return parseFeed(xml, src.feed).filter((i) => !seen.has(i.sid)).slice(0, want);
}

function localItems(src, want, seen) {
  const found = [];
  if (src.kind === 'eagle') {
    const images = path.join(src.url, 'images');
    for (const d of fs.readdirSync(images)) {
      const meta = readJson(path.join(images, d, 'metadata.json'), null);
      if (!meta || meta.isDeleted || seen.has(String(meta.id))) continue;
      let file = path.join(images, d, `${meta.name}.${meta.ext}`);
      if (!EXT.test(file) || !fs.existsSync(file) || fs.statSync(file).size > 25e6) file = path.join(images, d, `${meta.name}_thumbnail.png`);
      if (path.dirname(path.resolve(file)) !== path.resolve(images, d) || !fs.existsSync(file)) continue;
      found.push({ sid: String(meta.id), file, link: meta.url || '', title: meta.name, note: meta.annotation || '', at: meta.modificationTime || 0 });
    }
  } else {
    const visit = (dir, depth) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith('.') || e.isSymbolicLink()) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (depth < 4) visit(p, depth + 1); continue; }
        if (!EXT.test(e.name)) continue;
        const st = fs.statSync(p);
        const sid = `${path.relative(src.url, p)}:${st.size}`;
        if (!seen.has(sid) && st.size <= 25e6) found.push({ sid, file: p, link: '', title: path.basename(e.name, path.extname(e.name)), at: st.mtimeMs });
      }
    };
    visit(src.url, 0);
  }
  return found.sort((a, b) => b.at - a.at).slice(0, want);
}

async function fetchImage(src, item) {
  if (item.file) return fs.readFileSync(item.file);
  if (src.kind === 'pinterest' && item.image.includes('/236x/')) {
    try { return (await safeFetch(item.image.replace('/236x/', '/736x/'))).body; } catch { /* fall back to the small one */ }
  }
  return (await safeFetch(item.image)).body;
}

async function syncOne(src) {
  const seen = new Set(src.seen || []);
  let added = 0, error = null;
  try {
    const items = src.kind === 'eagle' || src.kind === 'folder' ? localItems(src, limit(), seen) : await webItems(src, limit(), seen);
    const one = async (item) => {
      try {
        const id = `p${sha(`${src.id}|${item.sid}`).slice(0, 10)}`;
        const image = cacheImage(await fetchImage(src, item), id);
        if (!image) return;
        savePin({ id, board: src.board, title: (item.title || src.board).slice(0, 80), url: item.link || null, note: item.note?.slice(0, 300) || null, source: src.id, image });
        seen.add(item.sid);
        added++;
      } catch (e) { log(`sync ${src.url}: ${e.message}`); }
    };
    for (let i = 0; i < items.length; i += 6) await Promise.all(items.slice(i, i + 6).map(one));
    if (items.length && !added) error = 'Found images but could not download any of them.';
  } catch (e) {
    error = e.message;
    log(`sync ${src.url}: ${e.message}`);
  }
  const list = load(); // re-read: she may have disconnected it meanwhile
  const at = list.findIndex((s) => s.id === src.id);
  if (at >= 0) {
    list[at] = { ...list[at], seen: [...new Set([...(list[at].seen || []), ...seen])], error, last_sync: new Date().toISOString() };
    save(list);
  }
  return { id: src.id, board: src.board, kind: src.kind, added, error };
}

export async function connect(input, board) {
  ensureVault();
  const found = await detect(input);
  if (found.kind === 'page') {
    const pin = await addPin({ url: found.url, board });
    return { kind: 'page', board: pin.board, added: 1, note: 'That is a single page, so it was pinned once. It will not update.' };
  }
  const id = `s${sha(found.feed || found.url).slice(0, 8)}`;
  const list = load();
  let src = list.find((s) => s.id === id);
  if (!src) {
    src = { id, kind: found.kind, url: found.url, feed: found.feed, board: boardName(board || found.name), added: new Date().toISOString(), seen: [] };
    save([...list, src]);
  }
  const result = await syncOne(src);
  if (result.error && !result.added && !src.last_sync) {
    save(load().filter((s) => s.id !== id));
    throw new Error(result.error);
  }
  return result;
}

export function disconnect(id) {
  const list = load();
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) return false;
  save(next);
  return true;
}

let running = null;
/** Sync every source, or only those not synced for `hours`. */
export function sync({ hours = 0 } = {}) {
  running ||= (async () => {
    const results = [];
    for (const s of load()) {
      if (hours && Date.now() - Date.parse(s.last_sync || 0) < hours * 36e5) continue;
      results.push(await syncOne(s));
    }
    return results;
  })().finally(() => { running = null; });
  return running;
}
