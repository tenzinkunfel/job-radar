@echo off
title JobRadar Dev Server
echo ===================================================
echo   Starting JobRadar ("Uber for Jobs") Dev Server...
echo ===================================================
set "PATH=C:\Program Files\nodejs;C:\Program Files\Git\cmd;%PATH%"

start http://localhost:5173/
"C:\Program Files\nodejs\node.exe" "node_modules\vite\bin\vite.js" --host --port 5173
pause
