@echo off
echo ===========================================
echo Starting AI Syllabus Analyzer Backend
echo ===========================================
echo.

cd backend

if not exist "venv" (
    echo Virtual environment not found!
    echo Please run setup first: setup-backend.bat
    exit /b 1
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Starting Flask backend server...
echo.
echo Backend will run on: http://localhost:5000
echo.
echo Note: On first run, the AI model (90MB) will download automatically.
echo This takes 1-2 minutes and only happens once.
echo.
echo Press Ctrl+C to stop the server
echo ===========================================
echo.

python app.py
