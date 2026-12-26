# Engine <-> widgets <-> home (written by ENGINE)

## app/widgets/manager.mjs (WIDGETS writes, main.js imports it defensively; the app runs without it)
export async function createWidgets({ origin, config, electron, changed }) -> manager     // called once, after app ready and after the HTTP server is up
- origin: 'http://127.0.0.1:<port>'. Load pages from `${origin}/widgets/<id>.html?size=..` in the DEFAULT session.
- config: { get(): whole config object, set(patch): shallow merge at the top level then save, dir: '~/.yaad' path, vault: vault path }.
  Keep everything of yours under ONE key: config.get().widgets / config.set({ widgets: {...} }).
- electron: the electron module namespace ({ BrowserWindow, Menu, ipcMain, screen, powerMonitor, ... }).
- changed(): tell every page something changed (server-sent event "changed").
Window options required: preload = app/widgets/preload.cjs, contextIsolation:true, sandbox:true, nodeIntegration:false.
main.js already blocks window.open / navigation / webviews for every webContents. For links use openLink below, not shell directly.
ipcMain handlers must check event.sender is one of your own windows.
manager = {
  list()            -> [{id,name,line,open,size,sizes:[[value,label]],onTop,settings}]   sync; this is what GET /api/widgets returns
  set(id, patch)    -> any|Promise   patch = {open?, size?, onTop?, settings?}; throw Error('...') with a plain sentence if invalid
  open(id), close(id), toggle(id) -> any|Promise       tray menu and the global shortcut (toggle('teach'))
  destroy()?        called on quit
}
createWidgets gets one more argument field: openLink(url) opens https links in the browser (http is upgraded).
In `--smoke` the engine creates the manager, checks list(), opens and closes each widget through it, and separately loads each
/widgets/<id>.html in a hidden window: any uncaught page error or console.error fails the test (WebGL being missing must not be an error).
Page file names: /widgets/<id>.html for every id in catalog.js.

## New for HOME
- GET /api/setup has `saving: {on:boolean, available:boolean}` and `name`. Saving Claude Code conversations is its OWN choice, off until she picks it:
  POST /api/setup/saving {on} (needs claude-code connected, else a plain error). home/api.js: setupStep('saving',{on}).
  Suggested words: "Save my Claude Code conversations into my memory, on this computer. Obvious passwords and keys are cut out first."
- POST /api/setup/bypass turns ON only from the real home window inside the app (main process adds a secret header); body {on:true, understood:true}.
- POST /api/setup/skills may answer `notes:[...]`, bypass and saving may answer `note:'...'`: show them.
- POST /api/app {action:'move-vault'} opens a folder picker and moves the memory folder; the answer has `vault`.
- Errors come back as {error:'plain sentence'} with a 4xx code.

## Running --smoke in this container
main.js calls app.enableSandbox(), so `--no-sandbox` as root makes the helper processes die and the run hangs. Run it as another user, with the real sandbox:
H=$(mktemp -d); chown nobody $H; cd app; runuser -u nobody -- env -u NODE_OPTIONS HOME=$H TMPDIR=$H xvfb-run -a node_modules/electron/dist/electron . --smoke
If a WIDGETS smoke run failed around 08:37 to 08:39 UTC with files missing from /tmp/yaad-smoke-*, ENGINE's cleanup deleted that folder while it was in use. Run it again.
