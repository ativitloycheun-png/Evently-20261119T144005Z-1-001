@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title evently - Event and Survey

echo ==================================================
echo   evently - Event ^& Survey
echo ==================================================
echo.

rem ---- 1. Node.js (need 20+) ----
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Opening the download page...
  echo         Install the LTS version, then run this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -p "process.versions.node.split('.')[0]"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 (
  echo [ERROR] Node.js %NODEMAJOR% is too old. Please install Node.js 20 or newer.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)

rem ---- 2. .env (database connection etc.) ----
if not exist ".env" (
  copy /y ".env.example" ".env" >nul
  echo [SETUP] Created .env from .env.example.
  echo         Fill in DATABASE_URL, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, save, then close Notepad.
  notepad ".env"
)
findstr /c:"USER:PASSWORD" ".env" >nul 2>nul
if not errorlevel 1 (
  echo [ERROR] .env still contains the placeholder USER:PASSWORD in DATABASE_URL.
  echo         Edit .env with your real PostgreSQL user/password/database, then run this file again.
  notepad ".env"
  pause
  exit /b 1
)

rem ---- 3. Install dependencies (first run only) ----
if not exist "node_modules" (
  echo [1/4] Installing dependencies - this takes a few minutes the first time...
  call npm install
  if errorlevel 1 ( echo [ERROR] npm install failed. & pause & exit /b 1 )
)

rem ---- 4. Build (first run, or when you run: start-evently.bat rebuild) ----
if /i "%~1"=="rebuild" if exist ".next" rmdir /s /q ".next"
if not exist ".next\BUILD_ID" (
  echo [2/4] Building the app...
  call npm run build
  if errorlevel 1 ( echo [ERROR] Build failed. & pause & exit /b 1 )
)

rem ---- 5. Database tables (safe to run every time) ----
echo [3/4] Applying database migrations...
call npm run db:migrate
if errorlevel 1 (
  echo.
  echo [ERROR] Could not reach the database. Check that:
  echo         - the PostgreSQL service is running
  echo         - the database in DATABASE_URL exists ^(create it in pgAdmin or: createdb evently^)
  echo         - the user/password in .env are correct
  pause
  exit /b 1
)

rem ---- 6. First-run admin account ----
if not exist ".seeded" (
  echo Creating the Super Admin account from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env ...
  call npm run db:seed
  if errorlevel 1 ( echo [ERROR] Seeding failed. & pause & exit /b 1 )
  echo done> ".seeded"
)

rem ---- 7. Start server and open the browser ----
echo [4/4] Starting the server. Keep this window open. Press Ctrl+C to stop.
echo       Opening http://localhost:3000/login ...
start "" /min cmd /c "timeout /t 7 /nobreak >nul & start http://localhost:3000/login"
call npm run start

echo.
echo Server stopped.
pause
