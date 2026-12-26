# CHANGE OF PLAN (overrides BRIEF.md wherever they differ)
The memory base is now a downloadable desktop app called **Yaad** (Urdu for memory / remembrance), for macOS and Windows, built with
Electron. One download, nothing else to install: no Python, no uv, no node on her machine. It talks to Claude Code, the Claude desktop
app and Codex over MCP, and has desktop widgets. Everything in BRIEF.md about privacy, copy, taste, test fake homes and the world
contract still holds. npm packages are allowed inside app/ only, and only `electron` and `electron-builder` as devDependencies; no runtime deps.

## Layout and owners
app/package.json, app/main.js, app/preload.cjs, app/engine/**, app/mcp.mjs, app/hook.mjs, app/connect.mjs, app/build/**, .github/workflows/release.yml, install/install.sh, install/install.ps1   ENGINE agent
app/widgets/**  (windows, html, css, js) and the widget manager module app/widgets/manager.mjs   WIDGETS agent
home/**         the main window + first-run setup screens   HOME agent
home/worlds/*   as before
kit/, README.md, CLAUDE.md   RULES agent
docs/           website, flora.js, grow.js   lead
(memory/ and setup/ are gone)

## How it runs
- The engine is plain Node ESM with no dependencies. The app's main process imports it and also serves the HTTP API of BRIEF.md on
  127.0.0.1 (same routes, same token rules); windows load http://127.0.0.1:<port>/ and /widgets/<id>.html.
- MCP server: the app's own binary as node. command = Yaad executable, args = [<unpacked path>/mcp.mjs], env = {ELECTRON_RUN_AS_NODE:"1"}.
  It works whether or not the app is open; both sides treat the vault files as the truth and notice each other's changes.
- Data: vault ~/MemoryBase (she can move it), everything else ~/.yaad/ (config.json, cache, logs, backups).
- Server id in every client: `yaad`. Tool names stay memory_*.

## Extra HTTP routes
GET  /api/setup            {firstRun, platform, clients:[{id:'claude-code'|'claude-desktop'|'codex', name, found, connected, note}], bypass:{on,previous}, skills:[{id,name,installed}], login:boolean, shortcut}
POST /api/setup/name       {name}
POST /api/setup/connect    {client, on}
POST /api/setup/skills     {on}            design rules + skills into ~/.claude/skills and, for Codex, ~/.agents/skills or the folder Codex documents today
POST /api/setup/bypass     {on, understood:true}     only ever from her own click on the explained switch; default off
POST /api/setup/done
GET  /api/widgets          [{id,name,line,open,size,sizes,onTop,settings}]     POST /api/widgets {id, open?, size?, onTop?, settings?}
GET  /api/today            {memory, pin, palette:[hex...], learned:[...], husband:"line"}
GET  /api/events           server-sent events: "changed" whenever the vault changes
POST /api/app              {action:'open-home'|'open-vault'|'quit'|'shortcut'|'login', value?}

## Widgets
garden (or any world she picks, live, small), teach (type or drop an image, one global shortcut opens it), pin (a pin from her boards, changes daily or on click),
palette (five colours from a board, click copies the hex), memory (one thing it knows about her), learned (what it learned this week), husband (one deadpan cringe line a day from her fake husband; easy to turn off).
