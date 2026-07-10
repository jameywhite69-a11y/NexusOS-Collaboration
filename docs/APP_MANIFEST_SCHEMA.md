# Signed Application Manifest Schema

Each application directory contains `manifest.json`, `manifest.sig`, and its Windows executable.

```json
{
  "schema_version": 1,
  "id": "studioos",
  "name": "StudioOS",
  "version": "1.0.0",
  "executable": "StudioOS.exe",
  "arguments": ["--from-nexusos"],
  "sha256": "64-lowercase-hex-characters",
  "publisher_thumbprints": ["WINDOWS-SIGNER-CERTIFICATE-THUMBPRINT"]
}
```

Rules:

- Unknown fields are rejected.
- `id` uses lowercase letters, digits, and hyphens only.
- `executable` is relative to the application directory; absolute paths and `..` are rejected.
- Arguments are fixed by the signed manifest. The renderer cannot add or change them.
- `sha256` must match the installed executable bytes.
- At least one allowlisted Authenticode signer thumbprint is required.
- `manifest.sig` is the base64 Ed25519 signature over the exact `manifest.json` bytes.
