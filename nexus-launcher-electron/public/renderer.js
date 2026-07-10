const elements = {
  badge: document.getElementById('statusBadge'),
  spinner: document.getElementById('spinner'),
  status: document.getElementById('statusText'),
  pid: document.getElementById('pid'),
  ownership: document.getElementById('ownership'),
  url: document.getElementById('coreUrl'),
  error: document.getElementById('errorText'),
  logs: document.getElementById('logs'),
  applications: document.getElementById('applications'),
  rejected: document.getElementById('rejectedApps'),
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

function renderApplications(result) {
  elements.applications.replaceChildren();
  for (const application of result.applications) {
    const card = document.createElement('div');
    card.className = 'app-card';
    const heading = document.createElement('h3');
    heading.textContent = application.name;
    const detail = document.createElement('p');
    detail.textContent = `v${application.version} · ${application.state}${application.pid ? ` · PID ${application.pid}` : ''}`;
    const button = document.createElement('button');
    button.textContent = application.state === 'running' ? 'Stop' : 'Launch';
    button.className = application.state === 'running' ? 'danger' : '';
    button.addEventListener('click', () => application.state === 'running'
      ? window.nexusDesktop.stopApplication(application.id)
      : window.nexusDesktop.launchApplication(application.id));
    card.append(heading, detail, button);
    elements.applications.append(card);
  }
  if (!result.applications.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No trusted signed applications are installed.';
    elements.applications.append(empty);
  }
  elements.rejected.hidden = !result.rejected.length;
  elements.rejected.replaceChildren();
  if (result.rejected.length) {
    const heading = document.createElement('strong');
    heading.textContent = 'Rejected packages';
    elements.rejected.append(heading);
    for (const rejected of result.rejected) {
      const line = document.createElement('p');
      line.textContent = `${rejected.id}: ${rejected.reason}`;
      elements.rejected.append(line);
    }
  }
}

function appendLog(entry) {
  if (elements.logs.textContent.startsWith('Waiting for')) elements.logs.textContent = '';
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
document.getElementById('refreshAppsButton').addEventListener('click', async () => renderApplications(await window.nexusDesktop.listApplications()));
document.getElementById('clearLogsButton').addEventListener('click', () => { elements.logs.textContent = ''; });

window.nexusDesktop.onCoreStatus(renderStatus);
window.nexusDesktop.onCoreLog(appendLog);
window.nexusDesktop.onApplicationStatus(renderApplications);

Promise.all([
  window.nexusDesktop.coreStatus(),
  window.nexusDesktop.coreLogs(),
  window.nexusDesktop.listApplications()
]).then(([status, logResult, apps]) => {
  renderStatus(status);
  renderApplications(apps);
  elements.logs.textContent = logResult.logs.length ? `${logResult.logs.join('\n')}\n` : 'Waiting for Core and bridge logs…';
});
