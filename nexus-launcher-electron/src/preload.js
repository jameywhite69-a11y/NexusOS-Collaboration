const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexusDesktop', {
  startCore: () => ipcRenderer.invoke('core-start'),
  stopCore: () => ipcRenderer.invoke('core-stop'),
  coreHealth: () => ipcRenderer.invoke('core-health'),
  coreLogs: () => ipcRenderer.invoke('core-logs'),
  launchStudioOS: () => ipcRenderer.invoke('launch-studioos')
});
