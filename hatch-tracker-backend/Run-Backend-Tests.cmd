@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-tests.ps1"
set "RESULT=%ERRORLEVEL%"
echo.
echo Backend test exit code: %RESULT%
pause
exit /b %RESULT%
