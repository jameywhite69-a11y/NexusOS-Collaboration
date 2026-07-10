const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  AppBridge,
  hashFile,
  validateManifest,
  verifyDetachedSignature
} = require('../src/app-bridge');

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexusos-app-bridge-'));
  const appsDir = path.join(root, 'apps');
  const appDir = path.join(appsDir, 'studioos');
  fs.mkdirSync(appDir, { recursive: true });
  const executable = path.join(appDir, 'StudioOS.exe');
  fs.writeFileSync(executable, 'signed executable fixture');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPath = path.join(root, 'public.pem');
  fs.writeFileSync(publicKeyPath, publicKey.export({ type: 'spki', format: 'pem' }));
  return { root, appsDir, appDir, executable, publicKeyPath, publicKey, privateKey };
}

async function writeSignedManifest(fixture, overrides = {}) {
  const manifest = {
    schema_version: 1,
    id: 'studioos',
    name: 'StudioOS',
    version: '1.0.0',
    executable: 'StudioOS.exe',
    arguments: ['--from-nexusos'],
    sha256: await hashFile(fixture.executable),
    publisher_thumbprints: ['A'.repeat(40)],
    ...overrides
  };
  const bytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(fixture.appDir, 'manifest.json'), bytes);
  fs.writeFileSync(
    path.join(fixture.appDir, 'manifest.sig'),
    crypto.sign(null, bytes, fixture.privateKey).toString('base64')
  );
  return manifest;
}

function fakeChild() {
  const child = new EventEmitter();
  child.pid = 4321;
  child.kill = signal => {
    setImmediate(() => child.emit('exit', 0, signal));
    return true;
  };
  return child;
}

test('detached Ed25519 signature rejects modified manifest bytes', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const bytes = Buffer.from('{"id":"studioos"}');
  const signature = crypto.sign(null, bytes, privateKey);
  assert.equal(verifyDetachedSignature(bytes, signature, publicKey), true);
  assert.equal(verifyDetachedSignature(Buffer.from('{"id":"tradeos"}'), signature, publicKey), false);
});

test('manifest schema rejects traversal, unknown fields, and missing publisher', () => {
  assert.throws(() => validateManifest({ schema_version: 1, id: 'studioos', name: 'x', version: '1', executable: '../x.exe', arguments: [], sha256: 'a'.repeat(64), publisher_thumbprints: ['A'.repeat(40)] }), /traversal/);
  assert.throws(() => validateManifest({ schema_version: 1, id: 'studioos', name: 'x', version: '1', executable: 'x.exe', arguments: [], sha256: 'a'.repeat(64), publisher_thumbprints: ['A'.repeat(40)], command: 'cmd.exe' }), /Unknown/);
  assert.throws(() => validateManifest({ schema_version: 1, id: 'studioos', name: 'x', version: '1', executable: 'x.exe', arguments: [], sha256: 'a'.repeat(64), publisher_thumbprints: [] }), /publisher/);
});

test('bridge validates, launches once with fixed arguments, and stops', async () => {
  const fixture = createFixture();
  await writeSignedManifest(fixture);
  const calls = [];
  const child = fakeChild();
  const bridge = new AppBridge({
    appsDir: fixture.appsDir,
    publicKeyPath: fixture.publicKeyPath,
    logDir: path.join(fixture.root, 'logs'),
    spawn: (command, args, options) => { calls.push({ command, args, options }); return child; },
    authenticodeVerifier: async () => ({ valid: true, thumbprint: 'A'.repeat(40) })
  });
  const loaded = await bridge.refresh();
  assert.equal(loaded.applications.length, 1);
  const launched = bridge.launch('studioos');
  const duplicate = bridge.launch('studioos');
  assert.equal(launched.status, 'running');
  assert.equal(duplicate.pid, launched.pid);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ['--from-nexusos']);
  assert.equal(calls[0].options.shell, false);
  const stopped = await bridge.stop('studioos');
  assert.equal(stopped.status, 'stopped');
});

test('bridge rejects hash mismatch and invalid manifest signature', async () => {
  const fixture = createFixture();
  await writeSignedManifest(fixture, { sha256: 'b'.repeat(64) });
  const bridge = new AppBridge({
    appsDir: fixture.appsDir,
    publicKeyPath: fixture.publicKeyPath,
    logDir: path.join(fixture.root, 'logs'),
    authenticodeVerifier: async () => ({ valid: true, thumbprint: 'A'.repeat(40) })
  });
  let loaded = await bridge.refresh();
  assert.match(loaded.rejected[0].reason, /SHA-256 mismatch/);
  fs.appendFileSync(path.join(fixture.appDir, 'manifest.json'), ' ');
  loaded = await bridge.refresh();
  assert.match(loaded.rejected[0].reason, /signature/);
});

test('bridge fails closed when trust key is absent', async () => {
  const fixture = createFixture();
  await writeSignedManifest(fixture);
  const bridge = new AppBridge({
    appsDir: fixture.appsDir,
    publicKeyPath: path.join(fixture.root, 'missing.pem'),
    logDir: path.join(fixture.root, 'logs')
  });
  const loaded = await bridge.refresh();
  assert.equal(loaded.applications.length, 0);
});
