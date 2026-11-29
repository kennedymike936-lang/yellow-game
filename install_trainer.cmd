@echo off
setlocal
if "%~1"=="" (
    powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0trainer_setup.ps1"
) else (
    powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0trainer_setup.ps1" -GameDir "%~1"
)
pause
