// Moving the vault to another folder. Copied and checked first; the old folder is renamed, never deleted.
import fs from 'node:fs';
import path from 'node:path';
import { saveConfig, vaultDir } from './paths.mjs';

const tally = (dir) => fs.readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).reduce((t, e) => [t[0] + 1, t[1] + fs.statSync(path.join(e.parentPath, e.name)).size], [0, 0]).join();

export function moveVault(parent) {
  if (process.env.YAAD_VAULT) throw new Error('The memory folder is set by YAAD_VAULT, so it cannot be moved here.');
  const from = fs.realpathSync(vaultDir());
  const to = path.join(fs.realpathSync(parent), 'MemoryBase');
  if (to === from) return to;
  if (to.startsWith(from + path.sep) || from.startsWith(to + path.sep)) throw new Error('Pick a folder outside the current memory folder.');
  if (fs.existsSync(to)) throw new Error('There is already a MemoryBase in that folder. Pick another one.');
  try {
    fs.cpSync(from, to, { recursive: true, errorOnExist: true, force: false, preserveTimestamps: true });
    if (tally(from) !== tally(to)) throw new Error('the copy did not match');
  } catch (e) {
    fs.rmSync(to, { recursive: true, force: true }); // only the copy made just now
    throw new Error(`Your memory is still where it was: ${e.message}.`);
  }
  saveConfig({ vault: to });
  // The old one stays as a backup, under a name nothing will mistake for the real one.
  try { fs.renameSync(from, `${from} (old, moved ${new Date().toISOString().slice(0, 10)} ${Date.now() % 1e5})`); } catch { /* in use: it simply stays */ }
  return to;
}
