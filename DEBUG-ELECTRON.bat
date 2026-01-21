@echo off
setlocal EnableExtensions EnableDelayedExpansion

REM Keep console open when double-clicked
if "%~1"=="" (
  cmd /k ""%~f0" __KEEP_OPEN__"
  exit /b
)

cd /d "%~dp0"

set "NM_LNK=%~dp0node_modules.lnk"
set "NODE_MODULES_DIR="

REM Fallback: if node_modules.lnk is missing, use local node_modules folder (if present)
if not exist "%NM_LNK%" (
  if exist "%~dp0node_modules" (
    set "NODE_MODULES_DIR=%~dp0node_modules"
    goto :HAVE_NM
  )
)


for /f "usebackq delims=" %%T in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "(New-Object -ComObject WScript.Shell).CreateShortcut('%NM_LNK%').TargetPath"`) do (
  set "NODE_MODULES_DIR=%%T"

REM Fallback: if node_modules.lnk is missing, use local node_modules folder (if present)
if not exist "%NM_LNK%" (
  if exist "%~dp0node_modules" (
    set "NODE_MODULES_DIR=%~dp0node_modules"
    goto :HAVE_NM
  )
)

)

:HAVE_NM
if not defined NODE_MODULES_DIR (
  echo.
  echo ERROR: Could not resolve node_modules shortcut:
  echo   %NM_LNK%
  echo.
  goto :END
)

set "NODE_PATH=%NODE_MODULES_DIR%"
set "PATH=%NODE_MODULES_DIR%\.bin;%PATH%"

set "PORT=5100"
set "NODE_ENV=development"
set "ELECTRON_IS_DEV=1"

cls
echo ==============================================
echo   LaunchPadStandalone Electron Dev Debug
echo ==============================================
echo.
echo ROOT: %cd%
echo node_modules: %NODE_MODULES_DIR%
echo PORT: %PORT%
echo.

echo Running: electron electron-main.js
echo (close or crash will NOT close this window)
echo.

REM Launch Electron directly from external node_modules
call "%NODE_MODULES_DIR%\.bin\electron.cmd" "%~dp0electron-main.js"
set EXITCODE=%errorlevel%

echo.
echo ----------------------------------------------
echo  Electron exited with code %EXITCODE%.
echo ----------------------------------------------

:END
echo.
pause
endlocal
exit /b
