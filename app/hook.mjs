// Claude Code Stop and SessionEnd hook: hands the transcript to a background process and returns at once.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { log } from './engine/paths.mjs';
import { ingest } from './engine/sessions.mjs';

const self = fileURLToPath(import.meta.url);

if (process.argv[2] === '--ingest') {
  try { ingest(process.argv[3]); } catch (e) { log(`hook ingest: ${e.message}`); }
} else {
  let raw = '';
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    try {
      const file = JSON.parse(raw).transcript_path;
      if (file && file.endsWith('.jsonl') && fs.existsSync(file)) {
        spawn(process.execPath, [self, '--ingest', file], {
          detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        }).unref();
      }
    } catch (e) { log(`hook: ${e.message}`); }
    process.exit(0);
  };
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { raw += d; });
  process.stdin.on('end', go);
  process.stdin.on('error', () => process.exit(0));
  setTimeout(go, 5000).unref();
}
