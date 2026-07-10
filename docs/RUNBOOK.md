# NexusOS v11.3 Runbook

## Supported development baseline

- Windows 11
- Python 3.12 or 3.14
- Node.js 24 LTS
- npm 11

## First-time setup

```powershell
.\scripts\setup_dev.bat
```

Setup creates `nexus-core\backend\.venv`, installs the pinned Python requirements, and runs `npm ci` from the committed lockfile.

## Start NexusOS

```powershell
.\scripts\start_electron_launcher.bat
```

The launcher starts the Core automatically. A manual Core command remains available only for diagnostics:

```powershell
.\scripts\start_core_manual.bat
```

## Validation

```powershell
cd nexus-core\backend
.venv\Scripts\python -m pytest -q
.venv\Scripts\python -m pip check

cd ..\..\nexus-launcher-electron
npm run validate
npm audit
```

Verify `http://127.0.0.1:8000/health` reports `platform: NexusOS`, `version: 11.3-alpha`, and `ready: true`.

## Recovery

- **Missing environment:** run `setup_dev.bat` once.
- **Port 8000 occupied:** stop the unrelated application; NexusOS will not kill or adopt it.
- **Core failed:** open Diagnostics in the launcher, save a ZIP, then use **Restart Core**.
- **Launcher closes:** the owned Core receives a graceful shutdown request; a forced process-tree cleanup runs only after timeout.
