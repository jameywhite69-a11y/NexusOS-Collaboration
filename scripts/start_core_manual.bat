@echo off
setlocal
cd /d "%~dp0..\nexus-core\backend"
if not exist ".venv\Scripts\python.exe" (
  echo NexusOS Core environment is missing. Run setup_dev.bat first.
  exit /b 1
)
call .venv\Scripts\activate
python -m app.service_runner
