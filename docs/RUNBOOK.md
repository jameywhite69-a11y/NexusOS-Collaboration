# NexusOS v11.4 Runbook

## Supported development baseline

- Windows 11
- Python 3.12 or 3.14
- Node.js 24 LTS and npm 11
- Electron 43.1.0

## Update and validate

```powershell
git switch feature/nexusos-v11.4-signed-app-bridge
.\scripts\setup_dev.bat

cd nexus-core\backend
.venv\Scripts\python -m pytest -q
.venv\Scripts\python -m pip check

cd ..\..\nexus-launcher-electron
npm run validate
npm audit
```

## Start NexusOS

```powershell
.\scripts\start_electron_launcher.bat
```

The Core should reach **Ready**. The Signed Applications panel should display either validated packages or **No trusted signed applications are installed**. A missing signing public key is a secure disabled state, not a startup failure.

## Install a signed application package

1. Complete the controlled key process in `SIGNING_RUNBOOK.md`.
2. Place the public key at `nexus-launcher-electron\resources\trust\nexus-app-signing-public.pem`.
3. Place the application in its own directory beneath `resources\apps`.
4. Add `manifest.json` using the strict schema.
5. Sign it outside the repository with `npm run sign:app -- manifest.json PRIVATE_KEY_PATH`.
6. Click **Revalidate** in the launcher.

Never place the private signing key in this repository or an application package.

## Acceptance checks

- Unsigned and modified manifests appear under Rejected packages and cannot launch.
- Hash mismatch, traversal, unknown fields, missing publisher, and unapproved publisher all fail closed.
- A trusted package launches once with only its signed arguments.
- Stop terminates the tracked application process tree.
- Diagnostics ZIP contains Core and bridge logs with secrets redacted.
