@echo off
rem Menjalankan Studio Warna Truk (Next.js) dan membuka browser.
cd /d "%~dp0"
rem Node bawaan PATH di komputer ini versi 6. Pakai Node 26 dari Zefaro bila ada.
set "ZNODE=%USERPROFILE%\.config\zefaro\bin\node\26"
if exist "%ZNODE%\node.exe" set "PATH=%ZNODE%;%PATH%"
if not exist node_modules call npm install
start "" http://localhost:5173
call npm run dev
