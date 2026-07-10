const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('nexusDesktop', {
  startCore: () => ipcRenderer.invoke('core:start'),
  stopCore: () => ipcRenderer.invoke('core:stop'),
  restartCore: () => ipcRenderer.invoke('core:restart'),
  coreStatus: () => ipcRenderer.invoke('core:status'),
  coreLogs: () => ipcRenderer.invoke('core:logs'),
  listApplications: () => ipcRenderer.invoke('apps:list'),
  launchApplication: id => ipcRenderer.invoke('apps:launch', id),
  stopApplication: id => ipcRenderer.invoke('apps:stop', id),
  exportDiagnostics: () => ipcRenderer.invoke('diagnostics:export'),
  onCoreStatus: callback => subscribe('core:status-changed', callback),
  onCoreLog: callback => subscribe('core:log', callback),
  onApplicationStatus: callback => subscribe('apps:status-changed', callback)
});
