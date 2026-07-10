# NexusOS v11.3 — Reliable Desktop Runtime & Diagnostics

This milestone turns the v11.2 Electron-managed backend prototype into a bounded, observable service lifecycle.

## Highlights

- Automatic Core startup with explicit `stopped`, `starting`, `ready`, `stopping`, and `failed` states.
- Verified NexusOS health identity and protection against unrelated port owners.
- Graceful shutdown with forced process-tree cleanup only as a timeout fallback.
- Timestamped, redacted, rotating logs and a user-created diagnostics ZIP.
- Locked Node/Python dependencies and a one-time setup command instead of installs during startup.
- Secure, context-isolated Electron IPC and automated Node/Python tests.

See [docs/RUNBOOK.md](docs/RUNBOOK.md) for setup, validation, and recovery.
