// Where everything lives. Computed on each call so tests can point HOME somewhere else.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** What this computer is. Only the tests ever change it, to try the other system's paths. */
export const host = { platform: process.platform, execPath: process.execPath, appDir: '' };

export const home = () => os.homedir();
export const dataDir = () => process.env.YAAD_HOME || path.join(home(), '.yaad');
export const vaultDir = () => process.env.YAAD_VAULT || config().vault || path.join(home(), 'MemoryBase');

/** The folder holding mcp.mjs, hook.mjs and engine/, always as real files on disk (unpacked from the asar). */
export const appDir = () => host.appDir || fileURLToPath(new URL('..', import.meta.url))
  .replace(/app\.asar(?=[\\/]|$)/, 'app.asar.unpacked').replace(/[\\/]$/, '');

/** A folder shipped with the app (resources/<name>) or, from a checkout, its sibling in the repo. */
export const resource = (name) => path.join(fileURLToPath(new URL('..', import.meta.url)), '..', name);

export function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
  catch { return fallback; }
}

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
let count = 0;

/**
 * Write a whole file or nothing. A link is followed, so the file it points at is the one replaced, and the file keeps
 * its permissions. Windows refuses the swap while something has the file open, so it is tried for about a second.
 */
export function writeAtomic(file, data, { mode } = {}) {
  let target = file;
  try { target = fs.realpathSync(file); } catch { fs.mkdirSync(path.dirname(file), { recursive: true }); }
  try { mode ??= fs.statSync(target).mode & 0o777; } catch { /* new file */ }
  const tmp = `${target}.${process.pid}-${++count}.tmp`;
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', ...(mode === undefined ? {} : { mode }) });
    if (mode !== undefined) fs.chmodSync(tmp, mode);
    for (let i = 0; ; i++) {
      try { fs.renameSync(tmp, target); return; }
      catch (e) {
        if (i >= 10 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        pause(100);
      }
    }
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

const configFile = () => path.join(dataDir(), 'config.json');
export const config = () => {
  const value = readJson(configFile(), {});
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
};

export function saveConfig(patch) {
  const file = configFile();
  // Settings that cannot be read are kept next to the new ones, never overwritten.
  if (fs.existsSync(file) && readJson(file, null) === null) fs.copyFileSync(file, `${file}.broken-${Date.now()}`);
  const next = { ...config(), ...patch };
  writeAtomic(file, JSON.stringify(next, null, 2));
  return next;
}

export function log(msg) {
  try {
    const file = path.join(dataDir(), 'logs', 'yaad.log');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file) && fs.statSync(file).size > 1e6) fs.rmSync(file);
    fs.appendFileSync(file, `${new Date().toISOString()} ${msg}\n`);
  } catch { /* logging must never break anything */ }
}
