@echo off
cd /d "%~dp0"
echo Installing dependencies... >> start_log.txt 2>&1
call npm install >> start_log.txt 2>&1
echo npm install done. Starting dev server... >> start_log.txt 2>&1
echo Open http://localhost:8080 in your browser >> start_log.txt 2>&1
call npm run dev:all >> start_log.txt 2>&1
echo Server stopped. >> start_log.txt 2>&1
pause
