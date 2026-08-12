@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install_trainer.ps1" -GameDir "%~1"
echo.
pause
