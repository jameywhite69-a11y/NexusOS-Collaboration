@echo off
setlocal
cd /d "%~dp0.."
python -m venv nexus-core\backend\.venv
call nexus-core\backend\.venv\Scripts\activate
python -m pip install --disable-pip-version-check -r nexus-core\backend\requirements-dev.txt
cd nexus-launcher-electron
npm ci
echo NexusOS v11.4 development environment is ready.
