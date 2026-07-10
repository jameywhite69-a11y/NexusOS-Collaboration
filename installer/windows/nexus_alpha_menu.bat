@echo off
echo NexusOS v11.2 Alpha Menu
echo 1. Start Electron Launcher
echo 2. Start Core manually
set /p choice=Choose:
if "%choice%"=="1" call "%~dp0..\..\scripts\start_electron_launcher.bat"
if "%choice%"=="2" call "%~dp0..\..\scripts\start_core_manual.bat"
pause
