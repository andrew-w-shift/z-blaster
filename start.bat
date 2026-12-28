@echo off
title Z-blaster server
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Z-blaster needs Node.js 22 or newer. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if exist "node_modules\ws\package.json" if exist "node_modules\three\package.json" if exist "node_modules\@fontsource\michroma\package.json" if exist "node_modules\@fontsource\share-tech-mono\package.json" goto run
echo Installing required files. This only happens once.
call npm install --omit=dev --no-fund --no-audit
if errorlevel 1 (
  echo The install failed. Check your internet connection and try again.
  pause
  exit /b 1
)
:run
start "Z-blaster server" /min cmd /c "node server\index.js --open || pause"
