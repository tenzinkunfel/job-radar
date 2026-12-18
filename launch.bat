@echo off
title Job Radar Launcher
echo ===================================================
echo   Starting Job Radar Dev Server...
echo ===================================================
echo.

cd /d "%~dp0"

start "" /B npm.cmd run dev

timeout /t 2 >nul
start http://localhost:5173

echo.
echo Job Radar is running at: http://localhost:5173
echo.
pause
