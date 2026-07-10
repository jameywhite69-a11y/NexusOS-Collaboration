const elements = {
  badge: document.getElementById('statusBadge'),
  spinner: document.getElementById('spinner'),
  status: document.getElementById('statusText'),
  pid: document.getElementById('pid'),
  ownership: document.getElementById('ownership'),
  url: document.getElementById('coreUrl'),
  error: document.getElementById('errorText'),
  logs: document.getElementById('logs'),
  start: document.getElementById('startButton'),
  restart: document.getElementById('restartButton'),
  stop: document.getElementById('stopButton'),
  diagnostics: document.getElementById('diagnosticsButton')
};

function renderStatus(status) {
  const state = status.state || 'stopped';
  const busy = state === 'starting' || state === 'stopping';
  elements.badge.textContent = state;
  elements.badge.className = `badge ${state}`;
  elements.spinner.hidden = !busy;
  elements.status.textContent = busy
    ? `Nexus Core is ${state}…`
    : state === 'ready' ? 'Nexus Core is ready.' : state === 'failed' ? 'Nexus Core needs attention.' : 'Nexus Core is stopped.';
  elements.pid.textContent = status.pid || '—';
  elements.ownership.textContent = status.owned ? 'Managed by this launcher' : state === 'ready' ? 'External verified NexusOS Core' : '—';
  elements.url.textContent = status.url || '—';
  elements.error.hidden = !status.lastError;
  elements.error.textContent = status.lastError || '';
  elements.start.disabled = busy || state === 'ready';
  elements.restart.disabled = busy || state === 'stopped';
  elements.stop.disabled = busy || state === 'stopped';
  elements.diagnostics.disabled = busy;
}

function appendLog(entry) {
  if (elements.logs.textContent === 'Waiting for Core logs…') elements.logs.textContent = '';
  elements.logs.textContent += `${entry}\n`;
  elements.logs.scrollTop = elements.logs.scrollHeight;
}

elements.start.addEventListener('click', () => window.nexusDesktop.startCore());
elements.stop.addEventListener('click', () => window.nexusDesktop.stopCore());
elements.restart.addEventListener('click', () => window.nexusDesktop.restartCore());
elements.diagnostics.addEventListener('click', async () => {
  const result = await window.nexusDesktop.exportDiagnostics();
  if (result.status === 'failed') appendLog(`Diagnostics export failed: ${result.error}`);
  if (result.status === 'saved') appendLog(`Diagnostics saved: ${result.path}`);
});
document.getElementById('clearLogsButton').addEventListener('click', () => { elements.logs.textContent = ''; });

window.nexusDesktop.onCoreStatus(renderStatus);
window.nexusDesktop.onCoreLog(appendLog);

Promise.all([window.nexusDesktop.coreStatus(), window.nexusDesktop.coreLogs()]).then(([status, logResult]) => {
  renderStatus(status);
  elements.logs.textContent = logResult.logs.length ? `${logResult.logs.join('\n')}\n` : 'Waiting for Core logs…';
});
