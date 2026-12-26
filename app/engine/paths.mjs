// Where everything lives. Computed on each call so tests can point HOME somewhere else.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const home = () => os.homedir();
export const dataDir = () => process.env.YAAD_HOME || path.join(home(), '.yaad');
export const vaultDir = () => process.env.YAAD_VAULT || config().vault || path.join(home(), 'MemoryBase');

/** The folder holding mcp.mjs, hook.mjs and engine/, always as real files on disk (unpacked from the asar). */
export const appDir = () => fileURLToPath(new URL('..', import.meta.url))
  .replace(/app\.asar(?=[\\/]|$)/, 'app.asar.unpacked').replace(/[\\/]$/, '');

/** A folder shipped with the app (resources/<name>) or, from a checkout, its sibling in the repo. */
export function resource(name) {
  const here = appDir();
  const packed = path.join(here, '..', name);
  if (/app\.asar\.unpacked$/.test(here) && fs.existsSync(packed)) return packed;
  return path.join(here, '..', name);
}

export function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
  catch { return fallback; }
}

export function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  try { fs.renameSync(tmp, file); }
  catch { fs.writeFileSync(file, data); fs.rmSync(tmp, { force: true }); } // file held open elsewhere
}

export const config = () => readJson(path.join(dataDir(), 'config.json'), {});

export function saveConfig(patch) {
  const next = { ...config(), ...patch };
  writeAtomic(path.join(dataDir(), 'config.json'), JSON.stringify(next, null, 2));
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
