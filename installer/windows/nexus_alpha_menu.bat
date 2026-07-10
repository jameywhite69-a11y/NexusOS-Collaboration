@echo off
echo NexusOS v11.3 Alpha Menu
echo 1. Set up development environment
echo 2. Start Electron Launcher and managed Core
echo 3. Start Core manually for diagnostics
set /p choice=Choose:
if "%choice%"=="1" call "%~dp0..\..\scripts\setup_dev.bat"
if "%choice%"=="2" call "%~dp0..\..\scripts\start_electron_launcher.bat"
if "%choice%"=="3" call "%~dp0..\..\scripts\start_core_manual.bat"
pause
