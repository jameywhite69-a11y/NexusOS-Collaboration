# Trusted application packages

Each application lives in its own directory with:

- `manifest.json` — strict schema, fixed executable path and arguments, SHA-256, publisher thumbprint.
- `manifest.sig` — base64 Ed25519 signature over the exact `manifest.json` bytes.
- The Authenticode-signed Windows executable and its package files.

No application is trusted until the manifest signature, path boundary, executable hash, and Windows publisher certificate all validate.
