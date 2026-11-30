const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('poc', {
  listSessions: () => ipcRenderer.invoke('poc:list'),
  history: (id) => ipcRenderer.invoke('poc:history', id),
  send: (payload) => ipcRenderer.invoke('poc:send', payload),
  interrupt: () => ipcRenderer.invoke('poc:interrupt'),
  reset: () => ipcRenderer.invoke('poc:reset'),
  onEvent: (cb) => ipcRenderer.on('poc:event', (_e, data) => cb(data))
});
