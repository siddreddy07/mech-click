'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mech', {
  get: () => ipcRenderer.invoke('state:get'),
  samples: (id) => ipcRenderer.invoke('samples:get', id),
  set: (patch) => ipcRenderer.send('state:set', patch),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onInput: (fn) => ipcRenderer.on('input', (_e, i) => fn(i)),
  openPermission: () => ipcRenderer.send('permission:open'),
  update: () => ipcRenderer.send('update:act'),
  changelog: (force) => ipcRenderer.invoke('changelog:get', force),
  onNavigate: (fn) => ipcRenderer.on('navigate', (_e, page) => fn(page)),
  uninstall: () => ipcRenderer.send('app:uninstall'),
  support: () => ipcRenderer.send('support:open'),
  online: () => ipcRenderer.send('network:online'),
  quit: () => ipcRenderer.send('app:quit'),
});
