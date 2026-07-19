@echo off
rem Temporary local-dev launcher: starts next dev detached, logging to .next-dev.log
cd /d %~dp0..
start "next-dev" /min cmd /c "npx next dev > .next-dev.log 2>&1"
exit /b 0
