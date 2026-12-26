// The `yaad` MCP server over stdio: one JSON-RPC message per line. Nothing but protocol goes to stdout.
// Speaks both the initialize handshake (2025-11-25 and earlier) and the per-request form (2026-07-28).
import readline from 'node:readline';
import { INSTRUCTIONS, TOOLS, callTool } from './engine/tools.mjs';
import { log, readJson } from './engine/paths.mjs';
import { sweep } from './engine/sessions.mjs';
import { sync } from './engine/sources.mjs';

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER = { name: 'yaad', title: 'Yaad', version: readJson(new URL('package.json', import.meta.url), {}).version || '1.0.0' };
const META = 'io.modelcontextprotocol/';

console.log = console.info = console.warn = console.debug = console.error; // keep stdout clean

process.stdout.on('error', () => process.exit(0)); // the app that started us has gone

const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
const fail = (id, code, message, data) => send({ id, error: { code, message, ...(data ? { data } : {}) } });
const listed = () => TOOLS.map(({ run, ...t }) => t);

async function handle(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined || typeof method !== 'string') return; // notifications and replies need no answer
  const version = params._meta?.[`${META}protocolVersion`];
  const modern = version !== undefined || method === 'server/discover';
  if (version !== undefined && version !== MODERN && !LEGACY.includes(version)) {
    return fail(id, -32022, 'Unsupported protocol version', { supported: [MODERN, ...LEGACY], requested: version });
  }
  const reply = (result, cache) => send({ id, result: modern
    ? { resultType: 'complete', ...result, ...(cache ? { ttlMs: 300000, cacheScope: 'private' } : {}), _meta: { [`${META}serverInfo`]: SERVER } }
    : result });

  if (method === 'initialize') {
    const asked = params.protocolVersion;
    return reply({ protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: INSTRUCTIONS });
  }
  if (method === 'server/discover') return reply({ supportedVersions: [MODERN, ...LEGACY], capabilities: { tools: {} }, instructions: INSTRUCTIONS }, true);
  if (method === 'ping') return reply({});
  if (method === 'tools/list') return reply({ tools: listed() }, true);
  if (method === 'tools/call') {
    if (!TOOLS.some((t) => t.name === params.name)) return fail(id, -32602, `Unknown tool: ${params.name}`);
    try {
      const text = await callTool(params.name, params.arguments);
      return reply({ content: [{ type: 'text', text: String(text) }], isError: false });
    } catch (e) {
      log(`${params.name}: ${e.stack || e.message}`);
      return reply({ content: [{ type: 'text', text: e.message }], isError: true });
    }
  }
  return fail(id, -32601, `Method not found: ${method}`);
}

const pending = new Set();
const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return fail(null, -32700, 'Parse error'); }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return fail(null, -32600, 'Invalid request');
  const job = handle(msg).catch((e) => { log(`mcp: ${e.stack || e.message}`); if (msg.id !== undefined) fail(msg.id, -32603, 'Internal error'); });
  pending.add(job);
  job.finally(() => pending.delete(job));
});
input.on('close', async () => {
  await Promise.allSettled([...pending]);
  process.stdout.write('', () => process.exit(0));
});

// Catch up quietly, after the client has had its first answers.
setTimeout(() => {
  try { sweep(); } catch (e) { log(`sweep: ${e.message}`); }
  sync({ hours: 6 }).catch((e) => log(`sync: ${e.message}`));
}, 1500).unref();
