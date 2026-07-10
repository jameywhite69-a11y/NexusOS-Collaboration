const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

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

async function main() {
  const [, , manifestArgument, privateKeyArgument] = process.argv;
  if (!manifestArgument || !privateKeyArgument) {
    throw new Error('Usage: node tools/sign-app-manifest.js <manifest.json> <private-key.pem>');
  }
  const manifestPath = path.resolve(manifestArgument);
  const privateKeyPath = path.resolve(privateKeyArgument);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const executablePath = path.resolve(path.dirname(manifestPath), manifest.executable);
  manifest.sha256 = await hashFile(executablePath);
  const bytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
  const privateKey = fs.readFileSync(privateKeyPath);
  const signature = crypto.sign(null, bytes, privateKey).toString('base64');
  fs.writeFileSync(manifestPath, bytes);
  fs.writeFileSync(path.join(path.dirname(manifestPath), 'manifest.sig'), `${signature}\n`);
  process.stdout.write(`Signed ${manifest.id} ${manifest.version}.\n`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
