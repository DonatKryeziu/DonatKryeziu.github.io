@echo off
rem One-time setup: installs the website engine and its plugins. Needs internet. Safe to run again.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22 or newer from https://nodejs.org and run this again.
  pause
  exit /b 1
)
echo Installing dependencies...
call npm ci
if errorlevel 1 (
  echo npm ci failed. Copy the messages above and send them to Claude.
  pause
  exit /b 1
)
echo Installing Quartz plugins...
call npx quartz plugin install --from-config
if errorlevel 1 (
  echo Plugin install failed. Copy the messages above and send them to Claude.
  pause
  exit /b 1
)
echo.
echo Setup finished. Now double-click preview.bat to see the site at http://localhost:8080
pause
