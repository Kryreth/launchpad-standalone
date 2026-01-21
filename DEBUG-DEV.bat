@echo off
setlocal EnableExtensions EnableDelayedExpansion

REM Keep console open when double-clicked
if "%~1"=="" (
  cmd /k ""%~f0" __KEEP_OPEN__"
  exit /b
)

cd /d "%~dp0"

:RESOLVE_NM
set "NM_LNK=%~dp0node_modules.lnk"
set "NODE_MODULES_DIR="

REM Fallback: if node_modules.lnk is missing, use local node_modules folder (if present)
if not exist "%NM_LNK%" (
  if exist "%~dp0node_modules" (
    set "NODE_MODULES_DIR=%~dp0node_modules"
    goto :HAVE_NM
  )
)


REM Resolve node_modules.lnk -> TargetPath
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
  echo Fix the shortcut target or re-create it.
  echo.
  goto :END
)

REM Use external node_modules WITHOUT installing anything
set "NODE_PATH=%NODE_MODULES_DIR%"
set "PATH=%NODE_MODULES_DIR%\.bin;%PATH%"

set "PORT=5100"
set "NODE_ENV=development"

:RESTART
cls
echo ==============================================
echo   LaunchPadStandalone Dev Environment
echo ==============================================
echo.
echo ROOT: %CD%
echo node_modules: %NODE_MODULES_DIR%
echo PORT: %PORT%
echo.

echo Running: node server/index.js
echo (close or crash will NOT close this window)
echo.

node "%~dp0server\index.js"
set "EXITCODE=%errorlevel%"

echo.
echo ----------------------------------------------
echo  dev server exited with code %EXITCODE%.
echo ----------------------------------------------
echo.
echo [R] Restart dev server
echo [Q] Quit and close this window
echo.
set /p CHOICE=Choose an option (R/Q) then ENTER: 
if /I "%CHOICE%"=="R" goto :RESTART
goto :END

:END
echo.
pause
endlocal
exit /b
