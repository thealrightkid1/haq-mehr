// The main window's only bridge: it can tell it is inside the app, and on which system.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('yaad', { inApp: true, platform: process.platform });
