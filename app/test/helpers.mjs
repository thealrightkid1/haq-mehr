// Every test gets its own throwaway home. Nothing here may ever touch the real one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { host } from '../engine/paths.mjs';

for (const k of ['CLAUDE_CONFIG_DIR', 'CODEX_HOME', 'XDG_CONFIG_HOME', 'YAAD_HOME', 'YAAD_VAULT']) delete process.env[k];

const APPS = {
  darwin: { execPath: '/Applications/Yaad.app/Contents/MacOS/Yaad', appDir: '/Applications/Yaad.app/Contents/Resources/app.asar.unpacked' },
  win32: { execPath: 'C:\\Users\\Some One\\AppData\\Local\\Programs\\Yaad\\Yaad.exe', appDir: 'C:\\Users\\Some One\\AppData\\Local\\Programs\\Yaad\\resources\\app.asar.unpacked' },
};

const made = [];
process.on('exit', () => { for (const d of made) try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* still in use */ } });

export function fakeHome(platform = process.platform) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'yaad-test-')));
  made.push(dir);
  Object.assign(process.env, { HOME: dir, USERPROFILE: dir, APPDATA: path.join(dir, 'AppData', 'Roaming'), LOCALAPPDATA: path.join(dir, 'AppData', 'Local'), PATH: '' });
  if (os.homedir() !== dir) throw new Error('The fake home is not in use.');
  Object.assign(host, { platform, execPath: process.execPath, appDir: '' }, APPS[platform]);
  return dir;
}
export const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
export const get = (file) => fs.readFileSync(file, 'utf8');
export const json = (file) => JSON.parse(get(file));
/** Every file under a folder with its contents, to compare before and after. */
export function snapshot(dir, skip = ['.yaad']) {
  const out = {};
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const p = path.join(e.parentPath, e.name), rel = path.relative(dir, p).split(path.sep).join('/');
    if (e.isFile() && !skip.some((s) => rel === s || rel.startsWith(`${s}/`))) out[rel] = get(p);
  }
  return out;
}
