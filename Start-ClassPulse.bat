@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo ==============================================
echo ClassPulse - Local Test / Folder Helper
echo Address: http://127.0.0.1:8790/
echo ==============================================
echo.
echo Checking for an old server on port 8790...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr LISTENING ^| findstr ":8790"') do (
  if not "%%P"=="0" (
    echo Stopping previous server process %%P
    taskkill /F /PID %%P >nul 2>nul
  )
)
timeout /t 1 /nobreak >nul
where py >nul 2>nul
if %errorlevel%==0 (
  start "ClassPulse Local Helper" /D "%~dp0" cmd /k "py -3 local_server.py"
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    start "ClassPulse Local Helper" /D "%~dp0" cmd /k "python local_server.py"
  ) else (
    echo Python was not found. Install Python 3 with Tcl/Tk support.
    pause
    exit /b 1
  )
)
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8790/?build=classpulse-v4-20261222-teacher-actions-admin-rtl-8790"
echo.
echo Keep the server window open. The same helper can be used by the GitHub Pages app.
pause
