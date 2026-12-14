# Run from: d:\pdf-platform\backend\
# Usage:    .\start.ps1
#           .\start.ps1 --port 8001
param([int]$Port = 8000)

$venv = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
& $venv -m uvicorn app.main:app --reload --host 0.0.0.0 --port $Port
