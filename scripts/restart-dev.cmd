@echo off
rem Restart the detached next dev server on port 3001 (picks up new .env).
cd /d %~dp0..
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do taskkill /F /PID %%a
timeout /t 2 /nobreak > nul
start "next-dev" /min cmd /c "npx next dev > .next-dev.log 2>&1"
echo restarted
exit /b 0
