@echo off
setlocal EnableExtensions EnableDelayedExpansion

REM One-click launcher: starts backend + Electron (dev) and keeps consoles open.

cd /d "%~dp0"

REM Choose a port (default 5100). If already used, Electron will auto-scan, but we try to keep it aligned.
set PORT=5100

start "LaunchPad Backend" cmd /k ""%~dp0DEBUG-DEV.bat" __KEEP_OPEN__ %PORT%"

REM Give backend a moment to boot before launching Electron.
timeout /t 2 >nul

start "LaunchPad Electron" cmd /k ""%~dp0DEBUG-ELECTRON.bat" __KEEP_OPEN__ %PORT%"

echo.
echo Launched backend and Electron.
echo PORT hint: %PORT%  (Electron will auto-detect if backend bumped ports)
echo.
pause

endlocal
