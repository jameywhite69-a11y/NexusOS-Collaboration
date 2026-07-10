const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

let coreProcess = null;
let coreLogs = [];

function logLine(line) {
  const text = String(line).trim();
  if (!text) return;
  coreLogs.push(text);
  if (coreLogs.length > 200) coreLogs.shift();
}

function startCore() {
  if (coreProcess) {
    return { status: 'already_running' };
  }

  const backendDir = path.join(__dirname, '../../nexus-core/backend');
  const isWin = process.platform === 'win32';
  const command = isWin ? 'cmd.exe' : 'python';
  const args = isWin
    ? ['/c', 'python -m uvicorn app.main:app --reload']
    : ['-m', 'uvicorn', 'app.main:app', '--reload'];

  coreProcess = spawn(command, args, {
    cwd: backendDir,
    shell: false
  });

  coreProcess.stdout.on('data', d => logLine(d));
  coreProcess.stderr.on('data', d => logLine(d));

  coreProcess.on('exit', code => {
    logLine(`Nexus Core exited with code ${code}`);
    coreProcess = null;
  });

  return { status: 'starting' };
}

function stopCore() {
  if (!coreProcess) return { status: 'not_running' };
  coreProcess.kill();
  coreProcess = null;
  return { status: 'stopping' };
}

function checkHealth() {
  return new Promise(resolve => {
    const req = http.get('http://127.0.0.1:8000/health', res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({ ok: true, statusCode: res.statusCode, body: data });
      });
    });
    req.on('error', err => resolve({ ok: false, error: err.message }));
    req.setTimeout(1200, () => {
      req.destroy();
      resolve({ ok: false, error: 'timeout' });
    });
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    title: 'NexusOS Launcher v11.2 Alpha',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, '../public/index.html'));
}

ipcMain.handle('core-start', async () => startCore());
ipcMain.handle('core-stop', async () => stopCore());
ipcMain.handle('core-health', async () => checkHealth());
ipcMain.handle('core-logs', async () => ({ logs: coreLogs }));

ipcMain.handle('launch-studioos', async () => {
  return {
    status: 'planned',
    message: 'v11.3 target: execute signed StudioOS bridge after validation.'
  };
});

app.whenReady().then(createWindow);

app.on('before-quit', () => {
  if (coreProcess) {
    try { coreProcess.kill(); } catch {}
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
