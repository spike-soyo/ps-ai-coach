@echo off
title PS AI Coach - Bridge Server
cd /d "%~dp0server"

echo ============================================
echo   PS AI Coach - Bridge Server
echo ============================================
echo.

REM Check if node_modules exists
if not exist "node_modules\" (
    echo [1/2] Installing dependencies...
    call npm install
    echo.
)

REM Check for .env file
if not exist ".env" (
    echo [WARNING] .env file not found!
    echo Copy .env.example to .env and set your provider API keys
    echo.
)

echo [2/2] Starting bridge server...
echo.
node server.js

pause
