@echo off
setlocal
rem Launch the local score board (index.html) in the default browser.
set "TARGET=%~dp0index.html"
if not exist "%TARGET%" (
  echo ERROR: index.html not found in the same folder as this bat file.
  pause
  exit /b 1
)
start "" "%TARGET%"
endlocal
