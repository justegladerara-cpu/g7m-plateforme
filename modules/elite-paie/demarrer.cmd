@echo off
rem Lance Elite Paie en local sur http://localhost:3000
cd /d "%~dp0"
set "PATH=%USERPROFILE%\.elite-tools\node-v26.15.0-win-x64;%PATH%"
where node >nul 2>nul || (echo Node.js introuvable. Voir README.md & pause & exit /b 1)
if not exist node_modules (echo Installation des dependances... & call npm install || (pause & exit /b 1))
if not exist .next\BUILD_ID (echo Compilation... & call npm run build || (pause & exit /b 1))
start "" http://localhost:3000
call npm run start
pause
