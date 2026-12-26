// Mood boards: one note per pin in Boards/<Board>/, images cached in Boards/_media.
import fs from 'node:fs';
import path from 'node:path';
import { log, vaultDir, writeAtomic } from './paths.mjs';
import { ensureVault, now, readNote, relPath, safeName, sha, unlink, walk, writeNote } from './notes.mjs';
import { safeFetch } from './net.mjs';

export const UNSORTED = 'Unsorted';
export const boardsDir = () => path.join(vaultDir(), 'Boards');
export const mediaDir = () => path.join(boardsDir(), '_media');
export const boardName = (s) => safeName(String(s || UNSORTED).replace(/^[_. ]+/, ''), 60);

// The app plugs in Electron's image tools here. Without them the original bytes are kept and resized later.
let processor = null;
export const setImageProcessor = (fn) => { processor = fn; };

/** Type and size from the file header, or null if it is not an image a browser can show. */
export function sniff(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { ext: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 10 && b.toString('latin1', 0, 3) === 'GIF') return { ext: 'gif', w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { ext: 'webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { ext: 'webp', w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
    return { ext: 'webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  if (b.length > 4 && b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { ext: 'jpg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      if (marker === 0xff) { i++; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
    return { ext: 'jpg', w: 600, h: 800 };
  }
  return null;
}

const safeKey = (s) => String(s).replace(/[^\w-]/g, '').slice(0, 40) || 'pin';
const webLink = (s) => (/^https?:\/\//i.test(s || '') ? String(s).slice(0, 2000) : null);

export function cacheImage(buffer, key) {
  const info = sniff(buffer);
  if (!info || !info.w || !info.h) return null;
  if (info.w * info.h > 80e6) return null;
  let out = { buffer, ...info, raw: info.ext === 'jpg' || info.ext === 'png' };
  if (processor) {
    try { const done = processor(buffer); if (done) out = { ...done, raw: false }; } catch (e) { log(`resize: ${e.message}`); }
  }
  const file = path.join(mediaDir(), `${safeKey(key)}.${out.ext}`);
  writeAtomic(file, out.buffer);
  return { image: relPath(file), w: out.w, h: out.h, tone: out.tone, palette: out.palette, raw: out.raw || null };
}

export function allPins({ removed = false } = {}) {
  const out = [];
  for (const file of walk(boardsDir(), removed ? ['_media'] : ['_media', '_Removed'])) {
    try {
      const { meta, body } = readNote(file);
      if (meta.type === 'pin') out.push({ file, meta, body });
    } catch (e) { log(`pin ${file}: ${e.message}`); }
  }
  return out;
}

const findPin = (id) => allPins().find((p) => String(p.meta.id) === id);
const pinFile = (board, title, id) => path.join(boardsDir(), boardName(board), `${safeName(title, 60)} (${id.slice(-5)}).md`);

const decode = (s) => s.replace(/&(amp|lt|gt|quot|apos|#39|#x27|#(\d+));/g, (m, e, n) =>
  (n ? String.fromCodePoint(Math.min(Number(n), 0x10ffff)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" }[e]));

export function pageMeta(html, url) {
  // Each tag is cut out first and read on its own, so a hostile page cannot make the matching slow.
  const found = new Map();
  for (const [t] of html.matchAll(/<meta\b[^>]{1,3000}>/gi)) {
    const attr = (n) => { const m = new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(t); return m && (m[1] ?? m[2]); };
    const name = (attr('property') || attr('name') || '').toLowerCase(), content = attr('content');
    if (name && content && !found.has(name)) found.set(name, decode(content).trim());
  }
  const tag = (...names) => names.map((n) => found.get(n)).find(Boolean) || null;
  const image = tag('og:image', 'og:image:url', 'twitter:image');
  let imageUrl = null;
  try { if (image) imageUrl = new URL(image, url).href; } catch { /* broken tag */ }
  return { title: tag('og:title', 'twitter:title') || decode(/<title[^>]{0,200}>([^<]{0,500})/i.exec(html)?.[1] || '').trim() || null,
    description: tag('og:description', 'description'), imageUrl };
}

export function savePin({ id, board, title, url, note, description, source, image }) {
  ensureVault();
  url = webLink(url);
  const meta = { type: 'pin', id, board: boardName(board), title, url, note, description, source, saved: now(), ...image };
  const file = pinFile(meta.board, title, id);
  const body = [image?.image ? `![](${path.posix.basename(image.image)})` : '', url || '', note || ''].filter(Boolean).join('\n\n');
  writeNote(file, meta, body || title);
  return { id, board: meta.board, title, url: url || null, image: image?.image || null, path: relPath(file) };
}

/** Pin a link, a local image file or raw image bytes. */
export async function addPin({ url, imagePath, bytes, board, title, note }) {
  const id = `p${sha(`${url || ''}|${imagePath || ''}|${now()}|${Math.random()}`).slice(0, 10)}`;
  let image = null, description;
  if (url && !webLink(url)) throw new Error('A pin needs an http or https link.');
  if (imagePath) {
    // Opening a network path on Windows sends the login to that server.
    if (/^[\\/]{2}/.test(imagePath)) throw new Error('Only images on this computer can be pinned.');
    if (!fs.statSync(imagePath).isFile()) throw new Error('That is not an image file.');
    if (fs.statSync(imagePath).size > 25e6) throw new Error('That image is larger than 25 MB.');
    bytes = fs.readFileSync(imagePath);
    title ||= path.basename(imagePath, path.extname(imagePath));
  }
  if (bytes) {
    image = cacheImage(bytes, id);
    if (!image) throw new Error('That file is not an image (JPEG, PNG, GIF or WebP).');
  }
  if (url) {
    const res = await safeFetch(url);
    if (res.type.startsWith('image/')) image ||= cacheImage(res.body, id);
    else {
      const meta = pageMeta(res.body.toString('utf8', 0, 1.5e6), res.url);
      title ||= meta.title;
      description = meta.description?.slice(0, 300);
      if (!image && meta.imageUrl) {
        try { image = cacheImage((await safeFetch(meta.imageUrl)).body, id); } catch (e) { log(`preview ${meta.imageUrl}: ${e.message}`); }
      }
    }
    title ||= new URL(url).hostname;
  }
  if (!url && !image) throw new Error('A pin needs a link or an image.');
  return savePin({ id, board, title: (title || 'Pin').slice(0, 120), url, note, description, image });
}

function relocate(pin, meta) {
  const next = pinFile(meta.board, meta.title || meta.id, String(meta.id));
  const target = meta.board === '_Removed' ? path.join(boardsDir(), '_Removed', path.basename(pin.file)) : next;
  writeNote(target, meta, pin.body);
  if (target !== pin.file) {
    fs.rmSync(pin.file);
    try { fs.rmdirSync(path.dirname(pin.file)); } catch { /* board still has pins */ }
  }
  return { id: String(meta.id), board: meta.board, path: relPath(target) };
}

export function updatePin(id, { board, title, note } = {}) {
  const pin = findPin(id);
  if (!pin) return null;
  const meta = { ...pin.meta };
  if (board) meta.board = boardName(board);
  if (title) meta.title = title;
  if (note !== undefined) meta.note = note;
  return relocate(pin, meta);
}

/** Removed pins move to Boards/_Removed, so nothing is lost and a sync does not bring them back. */
export function removePin(id) {
  const pin = findPin(id);
  if (!pin) return false;
  relocate(pin, { ...pin.meta, board: '_Removed', removed: now() });
  return true;
}

export function boards() {
  const map = new Map();
  for (const { meta } of allPins()) {
    const name = String(meta.board || UNSORTED);
    if (!map.has(name)) map.set(name, []);
    const image = meta.image ? path.posix.basename(String(meta.image)) : '';
    map.get(name).push({ id: String(meta.id), src: image ? `/media/${encodeURIComponent(image)}` : '', w: Number(meta.w) || 600, h: Number(meta.h) || 800,
      title: String(meta.title || ''), url: webLink(meta.url), note: String(meta.note || meta.description || ''), tone: /^#[0-9a-f]{6}$/i.test(meta.tone) ? meta.tone : '#8a8580',
      palette: [].concat(meta.palette || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)), saved: String(meta.saved || '') });
  }
  return [...map].sort((a, b) => (a[0] === UNSORTED) - (b[0] === UNSORTED) || b[1].length - a[1].length)
    .map(([board, pins]) => ({ board, pins: pins.sort((a, b) => b.saved.localeCompare(a.saved)) }));
}

/** Resize images saved by a process that had no image tools. Returns how many were done. */
export function processPending() {
  if (!processor) return 0;
  let n = 0;
  for (const pin of allPins()) {
    if (!pin.meta.raw || !pin.meta.image) continue;
    const meta = { ...pin.meta };
    delete meta.raw;
    try {
      const old = path.join(mediaDir(), path.posix.basename(unlink(meta.image)));
      const fresh = cacheImage(fs.readFileSync(old), String(meta.id));
      if (fresh) {
        Object.assign(meta, fresh);
        if (path.basename(fresh.image) !== path.basename(old)) fs.rmSync(old, { force: true });
        n++;
      }
    } catch (e) { log(`resize ${meta.id}: ${e.message}`); }
    delete meta.raw; // tried once; what cannot be resized stays as it came
    writeNote(pin.file, meta, pin.body);
  }
  return n;
}
