const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', { on: f => ipcRenderer.on('state', (e, o) => f(o)), skip: () => ipcRenderer.send('skip') });
