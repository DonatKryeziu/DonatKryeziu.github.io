@echo off
rem Syncs the notes, then starts a LOCAL preview at http://localhost:8080
rem Nothing is published. Press Ctrl+C in this window to stop.
cd /d "%~dp0"
if not exist "%~dp0node_modules" (
  echo The site is not set up in this folder yet. Double-click setup.bat first.
  pause
  exit /b 1
)
call "%~dp0sync-notes.bat"
if errorlevel 1 exit /b 1
echo Starting the preview. Open http://localhost:8080 in your browser.
call npx quartz build --serve
echo.
echo The preview stopped. Messages above show why.
pause
