const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough, Writable } = require('node:stream');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { CoreService, parseHealthBody, redact } = require('../src/core-service');

function fakeChild(pid = 9001) {
  const child = new EventEmitter();
  child.pid = pid;
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.stdin = new Writable({
    write(chunk, _encoding, callback) {
      if (String(chunk).includes('shutdown')) setImmediate(() => child.emit('exit', 0, null));
      callback();
    }
  });
  child.kill = () => child.emit('exit', 0, 'SIGKILL');
  return child;
}

test('health parsing validates NexusOS identity', () => {
  assert.deepEqual(parseHealthBody('{"status":"ok","platform":"NexusOS"}').ready, true);
  assert.equal(parseHealthBody('<html>').nexus, false);
});

test('log redaction removes credentials', () => {
  assert.equal(redact('token=abc123 password=hunter2'), 'token=[REDACTED] password=[REDACTED]');
});

test('service reaches ready once and stops gracefully', async () => {
  const child = fakeChild();
  let spawnCount = 0;
  let healthCount = 0;
  let instanceId;
  const service = new CoreService({
    backendDir: process.cwd(),
    logDir: path.join(os.tmpdir(), 'nexusos-core-service-tests'),
    readinessDelayMs: 1,
    readinessAttempts: 3,
    spawn: (_command, _args, options) => {
      spawnCount += 1;
      instanceId = options.env.NEXUS_INSTANCE_ID;
      return child;
    },
    healthCheck: async () => {
      healthCount += 1;
      if (healthCount === 1) return { reachable: false };
      if (healthCount === 2) return { reachable: false };
      return { reachable: true, nexus: true, ready: true, data: { instance_id: instanceId } };
    }
  });

  const ready = await service.start();
  const duplicate = await service.start();
  assert.equal(ready.state, 'ready');
  assert.equal(duplicate.state, 'ready');
  assert.equal(spawnCount, 1);
  const stopped = await service.stop();
  assert.equal(stopped.state, 'stopped');
});

test('service refuses a non-NexusOS port owner', async () => {
  const service = new CoreService({
    backendDir: process.cwd(),
    logDir: path.join(os.tmpdir(), 'nexusos-core-service-tests'),
    healthCheck: async () => ({ reachable: true, nexus: false, ready: false, data: {} })
  });
  const result = await service.start();
  assert.equal(result.state, 'failed');
  assert.match(result.lastError, /occupied/);
});
