const { EventEmitter } = require('events');
const { execFile: nodeExecFile, spawn: nodeSpawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const execFile = promisify(nodeExecFile);
const APP_ID_PATTERN = /^[a-z][a-z0-9-]{1,63}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const THUMBPRINT_PATTERN = /^[a-f0-9]{40,64}$/i;
const MANIFEST_KEYS = new Set([
  'schema_version', 'id', 'name', 'version', 'executable', 'arguments',
  'sha256', 'publisher_thumbprints'
]);

function redact(value) {
  return String(value)
    .replace(/((?:token|api[_-]?key|password|secret)\s*[=:]\s*)[^\s,;]+/gi, '$1[REDACTED]');
}

function isPathInside(candidate, parent) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('Manifest must be a JSON object.');
  }
  for (const key of Object.keys(manifest)) {
    if (!MANIFEST_KEYS.has(key)) throw new Error(`Unknown manifest field: ${key}`);
  }
  if (manifest.schema_version !== 1) throw new Error('Unsupported manifest schema_version.');
  if (!APP_ID_PATTERN.test(manifest.id || '')) throw new Error('Invalid application id.');
  if (typeof manifest.name !== 'string' || !manifest.name.trim() || manifest.name.length > 100) {
    throw new Error('Invalid application name.');
  }
  if (typeof manifest.version !== 'string' || !manifest.version.trim() || manifest.version.length > 40) {
    throw new Error('Invalid application version.');
  }
  if (typeof manifest.executable !== 'string' || !manifest.executable || path.isAbsolute(manifest.executable)) {
    throw new Error('Executable must be a relative path.');
  }
  const segments = manifest.executable.split(/[\\/]+/);
  if (segments.includes('..') || segments.includes('.')) throw new Error('Executable path traversal is forbidden.');
  if (!Array.isArray(manifest.arguments) || manifest.arguments.length > 32) {
    throw new Error('Manifest arguments must be an array of at most 32 values.');
  }
  for (const argument of manifest.arguments) {
    if (typeof argument !== 'string' || argument.length > 500 || /[\0\r\n]/.test(argument)) {
      throw new Error('Invalid manifest argument.');
    }
  }
  if (!SHA256_PATTERN.test(manifest.sha256 || '')) throw new Error('Invalid executable SHA-256.');
  if (!Array.isArray(manifest.publisher_thumbprints) || manifest.publisher_thumbprints.length === 0) {
    throw new Error('At least one publisher thumbprint is required.');
  }
  for (const thumbprint of manifest.publisher_thumbprints) {
    if (!THUMBPRINT_PATTERN.test(String(thumbprint).replace(/\s/g, ''))) {
      throw new Error('Invalid publisher thumbprint.');
    }
  }
  return manifest;
}

function verifyDetachedSignature(manifestBytes, signatureBytes, publicKeyBytes) {
  return crypto.verify(null, manifestBytes, publicKeyBytes, signatureBytes);
}

async function hashFile(filePath) {
  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const input = fs.createReadStream(filePath);
    input.on('data', chunk => hash.update(chunk));
    input.on('error', reject);
    input.on('end', resolve);
  });
  return hash.digest('hex');
}

async function defaultAuthenticodeVerifier(executablePath, allowedThumbprints, platform = process.platform) {
  if (platform !== 'win32') {
    return { valid: false, error: 'Windows Authenticode verification is required.' };
  }
  const script = [
    '$s=Get-AuthenticodeSignature -LiteralPath $env:NEXUS_VERIFY_PATH',
    '$t=if($s.SignerCertificate){$s.SignerCertificate.Thumbprint}else{\'\'}',
    '[pscustomobject]@{status=[string]$s.Status;thumbprint=$t}|ConvertTo-Json -Compress'
  ].join(';');
  try {
    const result = await execFile('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script
    ], {
      env: { ...process.env, NEXUS_VERIFY_PATH: executablePath },
      windowsHide: true,
      timeout: 10000,
      maxBuffer: 1024 * 1024
    });
    const parsed = JSON.parse(result.stdout.trim());
    const actual = String(parsed.thumbprint || '').replace(/\s/g, '').toUpperCase();
    const allowed = allowedThumbprints.map(item => String(item).replace(/\s/g, '').toUpperCase());
    if (parsed.status !== 'Valid') return { valid: false, error: `Authenticode status: ${parsed.status}` };
    if (!allowed.includes(actual)) return { valid: false, error: 'Publisher certificate is not allowlisted.' };
    return { valid: true, thumbprint: actual };
  } catch (error) {
    return { valid: false, error: `Authenticode verification failed: ${error.message}` };
  }
}

class AppBridge extends EventEmitter {
  constructor(options = {}) {
    super();
    this.appsDir = options.appsDir;
    this.publicKeyPath = options.publicKeyPath;
    this.logDir = options.logDir || path.join(this.appsDir, 'logs');
    this.logFile = path.join(this.logDir, 'nexus-app-bridge.log');
    this.spawn = options.spawn || nodeSpawn;
    this.platform = options.platform || process.platform;
    this.authenticodeVerifier = options.authenticodeVerifier || defaultAuthenticodeVerifier;
    this.applications = new Map();
    this.rejected = [];
    this.processes = new Map();
  }

  appendLog(message) {
    const entry = `${new Date().toISOString()} [bridge] ${redact(message)}`;
    try {
      fs.mkdirSync(this.logDir, { recursive: true });
      fs.appendFileSync(this.logFile, `${entry}\n`, 'utf8');
    } catch {}
    this.emit('log', entry);
  }

  statusFor(application) {
    const child = this.processes.get(application.id);
    return {
      id: application.id,
      name: application.name,
      version: application.version,
      state: child ? 'running' : 'available',
      pid: child ? child.pid : null,
      publisherThumbprint: application.publisherThumbprint
    };
  }

  list() {
    return {
      applications: [...this.applications.values()].map(app => this.statusFor(app)),
      rejected: this.rejected.map(item => ({ id: item.id, reason: item.reason }))
    };
  }

  hasRunningApplications() {
    return this.processes.size > 0;
  }

  async validateApplication(applicationDir, publicKeyBytes) {
    const manifestPath = path.join(applicationDir, 'manifest.json');
    const signaturePath = path.join(applicationDir, 'manifest.sig');
    const manifestBytes = fs.readFileSync(manifestPath);
    const signatureBytes = Buffer.from(fs.readFileSync(signaturePath, 'utf8').trim(), 'base64');
    if (!signatureBytes.length || !verifyDetachedSignature(manifestBytes, signatureBytes, publicKeyBytes)) {
      throw new Error('Manifest signature is missing or invalid.');
    }
    const manifest = validateManifest(JSON.parse(manifestBytes.toString('utf8')));
    const appsRoot = fs.realpathSync.native(this.appsDir);
    const realApplicationDir = fs.realpathSync.native(applicationDir);
    if (!isPathInside(realApplicationDir, appsRoot)) throw new Error('Application directory escapes the trusted root.');
    const executablePath = fs.realpathSync.native(path.resolve(realApplicationDir, manifest.executable));
    if (!isPathInside(executablePath, realApplicationDir)) throw new Error('Executable escapes the application directory.');
    const stat = fs.statSync(executablePath);
    if (!stat.isFile()) throw new Error('Executable is not a regular file.');
    const actualHash = await hashFile(executablePath);
    if (actualHash.toLowerCase() !== manifest.sha256.toLowerCase()) throw new Error('Executable SHA-256 mismatch.');
    const publisher = await this.authenticodeVerifier(
      executablePath,
      manifest.publisher_thumbprints,
      this.platform
    );
    if (!publisher.valid) throw new Error(publisher.error || 'Publisher verification failed.');
    return {
      ...manifest,
      executablePath,
      workingDirectory: realApplicationDir,
      publisherThumbprint: publisher.thumbprint || null
    };
  }

  async refresh() {
    this.applications.clear();
    this.rejected = [];
    if (!fs.existsSync(this.appsDir)) fs.mkdirSync(this.appsDir, { recursive: true });
    if (!fs.existsSync(this.publicKeyPath)) {
      this.appendLog('Trust key missing; application bridge remains disabled.');
      return this.list();
    }
    let publicKeyBytes;
    try {
      publicKeyBytes = fs.readFileSync(this.publicKeyPath);
      crypto.createPublicKey(publicKeyBytes);
    } catch (error) {
      this.appendLog(`Trust key invalid: ${error.message}`);
      return this.list();
    }
    const entries = fs.readdirSync(this.appsDir, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const appDir = path.join(this.appsDir, entry.name);
      try {
        const application = await this.validateApplication(appDir, publicKeyBytes);
        if (this.applications.has(application.id)) throw new Error('Duplicate application id.');
        this.applications.set(application.id, application);
        this.appendLog(`Validated ${application.id} ${application.version}.`);
      } catch (error) {
        this.rejected.push({ id: entry.name, reason: error.message });
        this.appendLog(`Rejected ${entry.name}: ${error.message}`);
      }
    }
    this.emit('status', this.list());
    return this.list();
  }

  launch(id) {
    if (!APP_ID_PATTERN.test(id || '')) return { status: 'rejected', error: 'Invalid application id.' };
    const application = this.applications.get(id);
    if (!application) return { status: 'rejected', error: 'Application is not trusted or installed.' };
    const running = this.processes.get(id);
    if (running) return { status: 'running', id, pid: running.pid };
    const child = this.spawn(application.executablePath, application.arguments, {
      cwd: application.workingDirectory,
      env: { ...process.env, NEXUS_LAUNCHED_APP_ID: application.id },
      shell: false,
      windowsHide: false,
      stdio: 'ignore'
    });
    this.processes.set(id, child);
    child.on('error', error => {
      if (this.processes.get(id) === child) this.processes.delete(id);
      this.appendLog(`Launch error for ${id}: ${error.message}`);
      this.emit('status', this.list());
    });
    child.on('exit', (code, signal) => {
      if (this.processes.get(id) === child) this.processes.delete(id);
      this.appendLog(`${id} exited (code=${code}, signal=${signal || 'none'}).`);
      this.emit('status', this.list());
    });
    this.appendLog(`Launched ${id} with fixed signed-manifest arguments.`);
    this.emit('status', this.list());
    return { status: 'running', id, pid: child.pid };
  }

  async stop(id) {
    if (!APP_ID_PATTERN.test(id || '')) return { status: 'rejected', error: 'Invalid application id.' };
    const child = this.processes.get(id);
    if (!child) return { status: 'stopped', id };
    try { child.kill('SIGTERM'); } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
    if (this.processes.get(id) === child) {
      if (this.platform === 'win32' && child.pid) {
        this.spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {
          shell: false, windowsHide: true, stdio: 'ignore'
        });
      } else {
        try { child.kill('SIGKILL'); } catch {}
      }
      this.processes.delete(id);
    }
    this.appendLog(`Stopped ${id}.`);
    this.emit('status', this.list());
    return { status: 'stopped', id };
  }

  async stopAll() {
    await Promise.all([...this.processes.keys()].map(id => this.stop(id)));
  }
}

module.exports = {
  AppBridge,
  defaultAuthenticodeVerifier,
  hashFile,
  isPathInside,
  validateManifest,
  verifyDetachedSignature
};
