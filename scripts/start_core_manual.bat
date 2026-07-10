@echo off
cd /d "%~dp0..\nexus-core\backend"
python -m venv .venv
call .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
