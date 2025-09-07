@echo off
setlocal enabledelayedexpansion

rem Windows setup script for Medical Health Records app
rem - Ensures Docker is running
rem - Copies .env from env.example if missing
rem - Starts PostgreSQL and MinIO via Docker Compose
rem - Installs Node dependencies
rem - Generates Prisma client and runs migrations
rem - Starts Next.js dev server

echo.
echo ==================================================
echo   Setting up Medical Health Records Application
echo ==================================================
echo.

rem Check Docker installed
where docker >nul 2>&1
if errorlevel 1 (
  echo Docker is not installed or not in PATH. Please install Docker Desktop.
  exit /b 1
)

rem Check Docker running
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker is not running. Please start Docker Desktop and try again.
  exit /b 1
)

rem Create .env from template if missing
if not exist .env (
  echo Creating .env file from template...
  copy /Y env.example .env >nul
  if errorlevel 1 (
    echo Failed to create .env from env.example. Ensure env.example exists.
    exit /b 1
  )
  echo .env file created. Review and update as needed.
) else (
  echo .env file already exists.
)

rem Start infrastructure
echo Starting PostgreSQL and MinIO with Docker Compose...
docker compose up -d
if errorlevel 1 (
  echo Failed to start Docker services.
  exit /b 1
)

rem Simple wait for services to start
echo Waiting 10 seconds for services to be ready...
timeout /t 10 /nobreak >nul

echo Installing Node.js dependencies...
call npm install
if errorlevel 1 (
  echo npm install failed.
  exit /b 1
)

echo Generating Prisma client...
call npx prisma generate
if errorlevel 1 (
  echo Prisma generate failed.
  exit /b 1
)

echo Running database migrations...
call npx prisma migrate dev --name init
if errorlevel 1 (
  echo Prisma migrate failed.
  exit /b 1
)

echo.
echo Setup complete!
echo App:          http://localhost:3000
echo MinIO Console: http://localhost:9001  (user: minioadmin  pass: minioadmin123)

echo Starting Next.js development server...
call npm run dev

endlocal
