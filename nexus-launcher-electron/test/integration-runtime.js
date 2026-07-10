const path = require('node:path');
const os = require('node:os');
const { CoreService } = require('../src/core-service');

async function main() {
  const service = new CoreService({
    backendDir: path.resolve(__dirname, '../../nexus-core/backend'),
    logDir: path.join(os.tmpdir(), 'nexusos-v11-3-integration-logs'),
    port: 8124,
    readinessAttempts: 40,
    readinessDelayMs: 150
  });
  const ready = await service.start();
  if (ready.state !== 'ready' || !ready.owned || !ready.pid) {
    throw new Error(`Core failed to reach ready: ${JSON.stringify(ready)}`);
  }
  const health = await service.checkHealth();
  if (!health.nexus || !health.ready || health.data.version !== '11.4-alpha') {
    throw new Error(`Unexpected health response: ${JSON.stringify(health)}`);
  }
  const stopped = await service.stop();
  if (stopped.state !== 'stopped' || service.process) {
    throw new Error(`Core failed to stop: ${JSON.stringify(stopped)}`);
  }
  const after = await service.checkHealth();
  if (after.reachable) throw new Error('Core remained reachable after shutdown.');
  process.stdout.write('NexusOS runtime integration passed.\n');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
