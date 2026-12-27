@echo off
cd /d "%~dp0"
set COBALT_API_URL=http://127.0.0.1:9000
set COBALT_INTERNAL_URL=http://127.0.0.1:9000
set PUBLIC_BASE_URL=http://localhost:3100
set NEXT_PUBLIC_SITE_URL=http://localhost:3100
if exist .env (
  for /f "usebackq tokens=1,* delims==" %%a in (".env") do set "%%a=%%b"
)
start "MediaForge POT" cmd /c "node pot-provider\server\build\main.js --host 127.0.0.1 --port 4416"
start "MediaForge Cobalt" cmd /c "python cobalt_local_server.py --host 127.0.0.1 --port 9000"
call npm run dev -- --port 3100
