const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const { AppBridge } = require('./app-bridge');
const { CoreService } = require('./core-service');

let mainWindow = null;
let coreService = null;
let appBridge = null;
let allowQuit = false;

function backendDirectory() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'nexus-core', 'backend');
  }
  return path.join(__dirname, '../../nexus-core/backend');
}

function applicationDirectory() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'apps');
  return path.join(__dirname, '../resources/apps');
}

function trustPublicKey() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'trust', 'nexus-app-signing-public.pem');
  return path.join(__dirname, '../resources/trust/nexus-app-signing-public.pem');
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function registerIpc() {
  ipcMain.handle('core:start', () => coreService.start());
  ipcMain.handle('core:stop', () => coreService.stop());
  ipcMain.handle('core:restart', () => coreService.restart());
  ipcMain.handle('core:status', () => coreService.snapshot());
  ipcMain.handle('core:logs', () => ({ logs: coreService.logs() }));
  ipcMain.handle('apps:list', () => appBridge.refresh());
  ipcMain.handle('apps:launch', (_event, id) => appBridge.launch(id));
  ipcMain.handle('apps:stop', (_event, id) => appBridge.stop(id));
  ipcMain.handle('diagnostics:export', async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save NexusOS diagnostics',
      defaultPath: `NexusOS-diagnostics-${new Date().toISOString().slice(0, 10)}.zip`,
      filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
    });
    if (result.canceled || !result.filePath) return { status: 'canceled' };
    return coreService.exportDiagnostics(result.filePath, appBridge.logFile);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    title: 'NexusOS Launcher v11.4 Alpha',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));
  mainWindow.webContents.once('did-finish-load', () => {
    send('core:status-changed', coreService.snapshot());
    appBridge.refresh();
    coreService.start();
  });
}

app.whenReady().then(() => {
  coreService = new CoreService({
    backendDir: backendDirectory(),
    logDir: app.getPath('logs')
  });
  appBridge = new AppBridge({
    appsDir: applicationDirectory(),
    publicKeyPath: trustPublicKey(),
    logDir: app.getPath('logs')
  });
  coreService.on('status', status => send('core:status-changed', status));
  coreService.on('log', entry => send('core:log', entry));
  appBridge.on('status', status => send('apps:status-changed', status));
  appBridge.on('log', entry => send('core:log', entry));
  registerIpc();
  createWindow();
});

app.on('before-quit', event => {
  if (allowQuit || !coreService || !appBridge) return;
  if (!coreService.isOwnedProcessRunning() && !appBridge.hasRunningApplications()) return;
  event.preventDefault();
  Promise.all([appBridge.stopAll(), coreService.stop()]).finally(() => {
    allowQuit = true;
    app.quit();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
