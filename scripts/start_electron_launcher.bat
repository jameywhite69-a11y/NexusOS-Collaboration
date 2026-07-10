@echo off
setlocal
cd /d "%~dp0..\nexus-launcher-electron"
if not exist "node_modules\electron" (
  echo Electron dependencies are missing. Run setup_dev.bat first.
  exit /b 1
)
npm start
