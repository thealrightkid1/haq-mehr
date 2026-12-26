// preload.cjs: the only bridge between a widget page and the window it sits in. manager.mjs checks everything that arrives.
const { contextBridge, ipcRenderer } = require('electron');
const say = (what, value) => ipcRenderer.send('yaad-widget', what, value);
contextBridge.exposeInMainWorld('yaadWidget', {
  hello: () => ipcRenderer.invoke('yaad-widget:hello'),
  drag: (on) => say('drag', !!on),
  nudge: (dx, dy) => say('nudge', [+dx || 0, +dy || 0]),
  menu: (info) => say('menu', info),
  through: (on) => say('through', !!on),
  size: (key) => say('size', String(key)),
  top: (on) => say('top', !!on),
  settings: (patch) => say('settings', patch),
  open: (url) => say('open', String(url)),
  close: () => say('close'),
  on: (fn) => { ipcRenderer.on('yaad-widget', (_e, what, value) => fn(what, value)); },
});
