@echo off
setlocal
chcp 65001 >nul

set "SCRIPT_DIR=%~dp0"
set "PS1=%SCRIPT_DIR%install_savedata21.ps1"

if not exist "%PS1%" (
  echo [ERROR] install_savedata21.ps1 was not found.
  echo Please extract and keep the whole folder together, then run again.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
echo.
pause
