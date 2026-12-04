@echo off
cd /d "%~dp0"
rem Desktop app when Electron is installed (run install.ps1 once per PC); otherwise
rem fall back to the plain server plus the default browser.
if exist "node_modules\electron\dist\electron.exe" (
    wscript.exe "%~dp0Forge.vbs"
    exit /b
)
echo Starting Forge...
start "Forge" cmd /k node server.js
timeout /t 2 /nobreak >nul
start http://localhost:3000
