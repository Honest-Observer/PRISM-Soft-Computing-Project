@echo off
echo =====================================================================
echo                PRISM-SC Backend API Launcher (Windows)
echo   Pure REST API & Soft Computing Engine (No Frontend Rendering)
echo =====================================================================
echo.

cd /d "%~dp0\backend"
echo [1/2] Verifying Python dependencies...
python -m pip install -r requirements.txt --quiet

echo [2/2] Launching PRISM-SC API Server on http://localhost:8000...
echo API Checkpoint: http://localhost:8000/
echo Swagger Docs:   http://localhost:8000/docs
echo Press Ctrl+C to shut down.
echo.

start http://localhost:8000/
python -m uvicorn main:app --host 0.0.0.0 --port 8000
