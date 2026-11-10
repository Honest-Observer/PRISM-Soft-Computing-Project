#!/usr/bin/env bash
# =====================================================================
#                PRISM-SC Backend API Launcher (macOS/Linux)
#   Pure REST API & Soft Computing Engine (No Frontend Rendering)
# =====================================================================

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR/backend"

echo "[1/2] Verifying Python dependencies..."
python3 -m pip install -r requirements.txt --quiet

echo "[2/2] Launching PRISM-SC API Server on http://localhost:8000..."
echo "API Checkpoint: http://localhost:8000/"
echo "Swagger Docs:   http://localhost:8000/docs"
echo "Press Ctrl+C to shut down."
echo ""

if which xdg-open > /dev/null; then
  xdg-open http://localhost:8000/ &
elif which open > /dev/null; then
  open http://localhost:8000/ &
fi

python3 -m uvicorn main:app --host 0.0.0.0 --port 8000
