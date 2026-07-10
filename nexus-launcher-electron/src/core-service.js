const { EventEmitter } = require('events');
const { spawn: nodeSpawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const TRANSITIONAL_STATES = new Set(['starting', 'stopping']);

function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

function redact(value) {
  return String(value)
    .replace(/(authorization:\s*bearer\s+)[^\s]+/gi, '$1[REDACTED]')
    .replace(/((?:token|api[_-]?key|password|secret)\s*[=:]\s*)[^\s,;]+/gi, '$1[REDACTED]');
}

function parseHealthBody(body) {
  try {
    const data = JSON.parse(body);
    return {
      data,
      nexus: data.platform === 'NexusOS',
      ready: data.status === 'ok' && data.ready !== false
    };
  } catch {
    return { data: null, nexus: false, ready: false };
  }
}

class CoreService extends EventEmitter {
  constructor(options = {}) {
    super();
    this.backendDir = options.backendDir;
    this.logDir = options.logDir || path.join(this.backendDir, 'logs');
    this.host = options.host || '127.0.0.1';
    this.port = options.port || 8000;
    this.readinessAttempts = options.readinessAttempts || 30;
    this.readinessDelayMs = options.readinessDelayMs || 400;
    this.requestTimeoutMs = options.requestTimeoutMs || 1200;
    this.stopTimeoutMs = options.stopTimeoutMs || 4000;
    this.maxLogLines = options.maxLogLines || 500;
    this.spawn = options.spawn || nodeSpawn;
    this.healthCheckOverride = options.healthCheck;
    this.platform = options.platform || process.platform;
    this.environment = options.environment || process.env;
    this.process = null;
    this.owned = false;
    this.instanceId = null;
    this.state = 'stopped';
    this.lastError = null;
    this.startedAt = null;
    this.logEntries = [];
    this.streamRemainders = { stdout: '', stderr: '' };
    this.logFile = path.join(this.logDir, 'nexus-core.log');
  }

  snapshot() {
    return {
      state: this.state,
      owned: this.owned,
      pid: this.process ? this.process.pid : null,
      instanceId: this.instanceId,
      startedAt: this.startedAt,
      lastError: this.lastError,
      url: `http://${this.host}:${this.port}`
    };
  }

  logs() {
    return [...this.logEntries];
  }

  isOwnedProcessRunning() {
    return Boolean(this.owned && this.process);
  }

  setState(state, extra = {}) {
    this.state = state;
    if (Object.prototype.hasOwnProperty.call(extra, 'lastError')) {
      this.lastError = extra.lastError;
    }
    const status = this.snapshot();
    this.emit('status', status);
    return status;
  }

  ensureLogDirectory() {
    fs.mkdirSync(this.logDir, { recursive: true });
    try {
      const stat = fs.statSync(this.logFile);
      if (stat.size > 2 * 1024 * 1024) {
        const previous = `${this.logFile}.1`;
        if (fs.existsSync(previous)) fs.unlinkSync(previous);
        fs.renameSync(this.logFile, previous);
      }
    } catch {}
  }

  appendLog(source, message) {
    const clean = redact(message).trim();
    if (!clean) return;
    const entry = `${new Date().toISOString()} [${source}] ${clean}`;
    this.logEntries.push(entry);
    if (this.logEntries.length > this.maxLogLines) this.logEntries.shift();
    try {
      this.ensureLogDirectory();
      fs.appendFileSync(this.logFile, `${entry}\n`, 'utf8');
    } catch {}
    this.emit('log', entry);
  }

  consumeChunk(source, chunk) {
    const text = this.streamRemainders[source] + String(chunk);
    const lines = text.split(/\r?\n/);
    this.streamRemainders[source] = lines.pop() || '';
    for (const line of lines) this.appendLog(source, line);
  }

  resolveRuntime() {
    const configured = this.environment.NEXUS_CORE_EXECUTABLE;
    if (configured) return { command: configured, args: [], kind: 'executable' };

    const pythonOverride = this.environment.NEXUS_PYTHON;
    const candidates = pythonOverride
      ? [pythonOverride]
      : this.platform === 'win32'
        ? [path.join(this.backendDir, '.venv', 'Scripts', 'python.exe')]
        : [path.join(this.backendDir, '.venv', 'bin', 'python')];

    const existing = candidates.find(candidate => fs.existsSync(candidate));
    const fallback = this.platform === 'win32' ? 'python.exe' : 'python3';
    return {
      command: existing || pythonOverride || fallback,
      args: ['-m', 'app.service_runner'],
      kind: 'python'
    };
  }

  async checkHealth() {
    if (this.healthCheckOverride) return this.healthCheckOverride();
    return new Promise(resolve => {
      let settled = false;
      const finish = result => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      const request = http.get({ hostname: this.host, port: this.port, path: '/health' }, response => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', chunk => { body += chunk; });
        response.on('end', () => {
          const parsed = parseHealthBody(body);
          finish({
            reachable: true,
            statusCode: response.statusCode,
            ...parsed
          });
        });
      });
      request.on('error', error => finish({ reachable: false, error: error.message }));
      request.setTimeout(this.requestTimeoutMs, () => {
        request.destroy();
        finish({ reachable: false, error: 'timeout' });
      });
    });
  }

  attachProcess(child) {
    if (child.stdout) child.stdout.on('data', chunk => this.consumeChunk('stdout', chunk));
    if (child.stderr) child.stderr.on('data', chunk => this.consumeChunk('stderr', chunk));
    child.on('error', error => {
      this.appendLog('launcher', `Core process error: ${error.message}`);
      this.lastError = error.message;
      if (this.process === child) this.process = null;
      this.owned = false;
      if (this.state !== 'stopping') this.setState('failed', { lastError: error.message });
    });
    child.on('exit', (code, signal) => {
      for (const source of ['stdout', 'stderr']) {
        if (this.streamRemainders[source]) this.appendLog(source, this.streamRemainders[source]);
        this.streamRemainders[source] = '';
      }
      this.appendLog('launcher', `Core exited (code=${code}, signal=${signal || 'none'}).`);
      if (this.process === child) this.process = null;
      this.owned = false;
      if (this.state === 'stopping') this.setState('stopped', { lastError: null });
      else if (this.state !== 'stopped') this.setState('failed', { lastError: `Core exited with code ${code}.` });
    });
  }

  async waitForReady() {
    for (let attempt = 1; attempt <= this.readinessAttempts; attempt += 1) {
      if (!this.process) throw new Error('Core process exited before it became ready.');
      const health = await this.checkHealth();
      if (health.reachable && !health.nexus) {
        throw new Error(`Port ${this.port} is occupied by a non-NexusOS service.`);
      }
      if (health.reachable && health.nexus && health.ready) {
        if (health.data.instance_id && health.data.instance_id !== this.instanceId) {
          throw new Error(`Port ${this.port} belongs to a different NexusOS instance.`);
        }
        return health;
      }
      this.appendLog('launcher', `Readiness check ${attempt}/${this.readinessAttempts} pending.`);
      await delay(this.readinessDelayMs);
    }
    throw new Error(`Nexus Core did not become ready within ${this.readinessAttempts * this.readinessDelayMs}ms.`);
  }

  async start() {
    if (TRANSITIONAL_STATES.has(this.state) || this.state === 'ready') return this.snapshot();

    const existing = await this.checkHealth();
    if (existing.reachable) {
      if (!existing.nexus) return this.setState('failed', { lastError: `Port ${this.port} is occupied by another service.` });
      this.owned = false;
      this.instanceId = existing.data.instance_id || null;
      this.startedAt = existing.data.started_at || null;
      return this.setState('ready', { lastError: null });
    }

    this.instanceId = crypto.randomUUID();
    this.startedAt = new Date().toISOString();
    this.owned = true;
    this.setState('starting', { lastError: null });
    const runtime = this.resolveRuntime();
    const child = this.spawn(runtime.command, runtime.args, {
      cwd: this.backendDir,
      env: {
        ...this.environment,
        NEXUS_INSTANCE_ID: this.instanceId,
        NEXUS_CORE_HOST: this.host,
        NEXUS_CORE_PORT: String(this.port)
      },
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    this.process = child;
    this.attachProcess(child);
    this.appendLog('launcher', `Starting Nexus Core with ${runtime.kind} runtime.`);

    try {
      await this.waitForReady();
      return this.setState('ready', { lastError: null });
    } catch (error) {
      this.lastError = error.message;
      this.appendLog('launcher', error.message);
      await this.stop();
      return this.setState('failed', { lastError: error.message });
    }
  }

  waitForExit(child, timeoutMs) {
    return new Promise(resolve => {
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      child.once('exit', () => finish(true));
      setTimeout(() => finish(false), timeoutMs);
    });
  }

  forceKill(child) {
    if (!child || !child.pid) return;
    if (this.platform === 'win32') {
      this.spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {
        windowsHide: true,
        stdio: 'ignore'
      });
    } else {
      try { child.kill('SIGKILL'); } catch {}
    }
  }

  async stop() {
    if (!this.process || !this.owned) {
      this.process = null;
      this.owned = false;
      return this.setState('stopped', { lastError: null });
    }
    const child = this.process;
    this.setState('stopping');
    const exitPromise = this.waitForExit(child, this.stopTimeoutMs);
    try {
      if (child.stdin && !child.stdin.destroyed) child.stdin.write('shutdown\n');
    } catch {}
    const graceful = await exitPromise;
    if (!graceful && this.process === child) {
      this.appendLog('launcher', 'Graceful shutdown timed out; forcing process-tree cleanup.');
      this.forceKill(child);
      await this.waitForExit(child, 1500);
    }
    if (this.process === child) this.process = null;
    this.owned = false;
    return this.setState('stopped', { lastError: null });
  }

  async restart() {
    await this.stop();
    return this.start();
  }

  async exportDiagnostics(outputPath, bridgeLogPath = null) {
    const runtime = this.resolveRuntime();
    if (runtime.kind !== 'python') {
      return { status: 'failed', error: 'Diagnostics export requires the Python runtime in this alpha build.' };
    }
    const args = ['-m', 'app.diagnostics', '--output', outputPath, '--log', this.logFile];
    if (bridgeLogPath) args.push('--bridge-log', bridgeLogPath);
    return new Promise(resolve => {
      const child = this.spawn(runtime.command, args, {
        cwd: this.backendDir,
        env: { ...this.environment, NEXUS_CORE_URL: `http://${this.host}:${this.port}` },
        shell: false,
        windowsHide: true
      });
      let errorText = '';
      if (child.stderr) child.stderr.on('data', chunk => { errorText += String(chunk); });
      child.on('error', error => resolve({ status: 'failed', error: error.message }));
      child.on('exit', code => resolve(code === 0
        ? { status: 'saved', path: outputPath }
        : { status: 'failed', error: redact(errorText) || `Exporter exited with code ${code}.` }));
    });
  }
}

module.exports = { CoreService, parseHealthBody, redact };
