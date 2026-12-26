# Shared brief: haq-mehr

A joke wedding gift from a designer to a designer friend. She opens a website (docs/, owned by the lead), then pastes the
repo link into Claude Code, which installs a personal memory base on her Mac or Windows PC with design rules already in it.
She can teach it, feed it references, connect Pinterest and other boards, and look at her memory as a garden, a night sky,
mehndi, a reef, a city, a brain or a wall of pins, switching whenever she likes.

Repo root = the folder this session calls `haq-mehr/`. It will be PUBLIC. Hard rules for every file:
- No personal data from this PC: no names of clients, brands, projects or people, no emails, no local paths, no quotes from the user's
  private notes. The giver is only ever "your husband"; she is only ever "you" or the name she types.
- No downloads, no CDN, no npm installs, no new packages on this PC. Web code is plain ES modules, no build step.
- Do not commit, push, or touch git. Do not edit files outside your own folder(s). `../dev/` is scratch (not in the repo).
- Never touch the real `~/.claude`, `~/.claude.json`, `~/.memorybase` or the user's vault on this PC, except to READ where told.
  Test with a fake home: set HOME and USERPROFILE to a new folder under ../dev/.
- Copy: plain, specific, warm, a bit funny. No em dashes, no "not X, it's Y", no triplets, no taglines, no tracked capitals labels,
  no emoji as icons.
- Design taste: only the subject on screen; everything not needed is tucked in one View menu. Soft edges, room to breathe. No gradient
  text, no purple-to-blue, no cards inside cards, no glow blobs behind text, no gold, no ornamental serifs.
- Browser testing: server already runs at http://localhost:8791/ and serves the parent folder, so this repo is at /haq-mehr/.
  Make your OWN tab with tabs_create, pass its tabId on every call, never touch the tab called "seed", close yours when done.
  The pane may be hidden, so requestAnimationFrame can run at about 1 fps there: judge looks from screenshots and measure speed by
  timing frame() calls yourself. This laptop has an Intel UHD 620: a frame must cost under 12 ms at 1440x900.
- Finish with a report under 200 words: what exists, what you tested and how, what is weak or unverified.

## Layout and owners
docs/     website, flora.js + grow.js (lead)
memory/   Python engine: mb.py (vault+index), server.py (MCP), boards.py (pins), sources.py (board connections), hook.py, home.py (local web server)
setup/    install.sh, install.ps1, setup.py
home/     the app she looks at. index.html, app.js, app.css, dev-data.js, worlds/<id>.js, lib/
kit/      kit/skills/<name>/SKILL.md, kit/seed/*.md (starter memories), kit/claude-md.md; plus root README.md and CLAUDE.md

## On her machine
~/MemoryBase            the vault: Profile.md, Memory/<Type>/*.md, Projects/, Boards/<Board>/*.md + Boards/_media, Inbox/, Sessions/
~/.memorybase/app       code copied from memory/ + home/ (+ docs/flora.js, docs/grow.js into app/home/lib/)
~/.memorybase/venv      Python made by uv (python 3.12)
~/.memorybase/config.json  {"vault","name","port","settings":{...view settings}}
~/.memorybase/index, logs, models, backups

## setup.py command line
setup.py --name "X" [--vault PATH] [--bypass] [--no-meaning-search] | --check | --uninstall | --open
Idempotent: running twice changes nothing twice. Backs up any file it edits to ~/.memorybase/backups/<timestamp>/ first.
--bypass is only ever passed after she has said yes in chat to a plain explanation. Default is `acceptEdits`-free: leave her mode alone.

## Memory types
how-i-work, like, dislike, idea, history, decision, lesson, person, fact, reference

## home.py HTTP API (127.0.0.1 only, default port 7863, next free port if taken)
GET  /                 home/index.html with <meta name="home-token" content="..."> filled in
GET  /api/data         {name, settings, memories:[{id,title,text,type,project,tags,created,updated,by}], boards:[{board,pins:[{id,src,w,h,title,url,note,tone,saved}]}], sources:[...], stats:{memories,pins,sessions}}
GET  /media/<file>     cached pin images
GET  /api/search?q=    {results:[{id,kind,title,text}]}
POST /api/settings     {partial settings}  -> merged settings
POST /api/memory       {text,type,title?}  ; POST /api/memory/update {id,text}; POST /api/memory/forget {id}
POST /api/pin          {url,board?,note?}  ; POST /api/pin/upload?board=&name= (raw image body) ; POST /api/pin/move {id,board} ; POST /api/pin/remove {id}
POST /api/connect      {url,board?} ; POST /api/disconnect {id} ; POST /api/sync
Every POST needs header X-Home-Token; reject wrong Host or a foreign Origin. No CORS headers.

## World module contract (home/worlds/<id>.js)
export default {
  id, name, line,                       // line = one plain sentence for the picker
  options: [{key,label,type:'select'|'range'|'toggle',values?:[[value,label]],min?,max?,step?,default}],   // 2 to 5, each clearly visible
  create(canvas, ctx) -> world          // fresh canvas each time; world picks its own context (2d or webgl2)
}
ctx = { palette:{ground,ink,types:{<type>:'#hex',...}}, reduced:boolean, name:string }
world = { setData(items), setOptions(opts), setPalette(palette), resize(w,h,dpr), frame(t,dt,pointer), hit(x,y)->item|null, focus(item|null), destroy() }
items = [{id,title,text,type,project,created,updated,seed(uint32),age(0 new..1 old)}]   0 to 2000 of them; must look good with 3, 30 and 600
pointer = {x,y,down,inside} in css pixels. frame() must be a pure function of time and state so a paused world can draw one still frame.
New memory arriving through setData while running should animate in (300-900 ms), everything else stays where it was: positions depend on
item.seed and type, never on array order.
reduced = true means: no drifting or parallax, gentle fades only.
Dev data: import {ITEMS} from '../dev-data.js' (owner: the home shell agent; make a local fake until it exists).
