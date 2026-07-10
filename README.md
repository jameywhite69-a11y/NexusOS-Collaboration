# NexusOS v11.4 — Signed Application Bridge

NexusOS v11.4 adds a fail-closed application bridge on top of the v11.3 managed desktop runtime.

## Security gates

- Detached Ed25519 signature over the exact application manifest bytes.
- Strict schema with a fixed relative executable path and fixed arguments.
- Real-path boundary enforcement that blocks traversal and symlink escapes.
- SHA-256 verification of the executable before every package is admitted.
- Windows Authenticode status and publisher-certificate thumbprint verification.
- No shell execution and no renderer-supplied executable path or arguments.
- Per-application lifecycle, bridge logs, and redacted diagnostics export.

The bridge launches nothing when the trust key is missing, invalid, or when any package check fails.

See [docs/RUNBOOK.md](docs/RUNBOOK.md), [docs/APP_MANIFEST_SCHEMA.md](docs/APP_MANIFEST_SCHEMA.md), and [docs/SIGNING_RUNBOOK.md](docs/SIGNING_RUNBOOK.md).
