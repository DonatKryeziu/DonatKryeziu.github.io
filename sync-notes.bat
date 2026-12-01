@echo off
rem Copies the published notes from the D vault into content\ (the folder the website is built from).
rem Only notes with "publish: true" in their properties are copied, plus the files they embed,
rem so private notes never reach the public repository. Never edit content\ by hand.
setlocal
set "VAULT="
for %%I in ("%~dp0..\D") do if exist "%%~fI\index.md" set "VAULT=%%~fI"
if not defined VAULT for %%I in ("%~dp0..\..\D") do if exist "%%~fI\index.md" set "VAULT=%%~fI"
if not defined VAULT (
  echo Could not find the D vault. It must sit next to the D-site folder on the Desktop.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0sync-notes.ps1" -Vault "%VAULT%" -Dest "%~dp0content"
if errorlevel 1 (
  echo Copying the notes failed.
  pause
  exit /b 1
)
exit /b 0
