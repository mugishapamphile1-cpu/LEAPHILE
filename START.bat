@echo off
title LEAPHILE - Plant Intelligence Platform
cd /d "%~dp0"
echo.
echo  ========================================
echo   LEAPHILE Ultimate - Plant Intelligence
echo  ========================================
echo.
echo  Installing / checking dependencies...
py -m pip install -r requirements.txt -q
if errorlevel 1 (
  echo  Failed to install packages. Check Python is installed.
  pause
  exit /b 1
)
echo.
echo  Starting server at http://127.0.0.1:8000
echo  Press Ctrl+C to stop.
echo.
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
pause
