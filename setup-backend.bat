@echo off
echo ===========================================
echo AI Syllabus Analyzer - Backend Setup
echo ===========================================
echo.

cd backend

echo Step 1: Creating Python virtual environment...
python -m venv venv

if %errorlevel% neq 0 (
    echo Failed to create virtual environment
    echo Please ensure Python 3 is installed: python --version
    exit /b 1
)

echo Virtual environment created
echo.

echo Step 2: Activating virtual environment...
call venv\Scripts\activate.bat

if %errorlevel% neq 0 (
    echo Failed to activate virtual environment
    exit /b 1
)

echo Virtual environment activated
echo.

echo Step 3: Installing Python dependencies...
python -m pip install --upgrade pip
pip install -r requirements.txt

if %errorlevel% neq 0 (
    echo Failed to install dependencies
    exit /b 1
)

echo Dependencies installed successfully
echo.

echo ===========================================
echo Backend Setup Complete!
echo ===========================================
echo.
echo To start the backend server:
echo   1. cd backend
echo   2. venv\Scripts\activate.bat
echo   3. python app.py
echo.
echo OR use the provided run script:
echo   python backend\run.py
echo.
echo Note: The AI model (90MB) will download automatically on first run
echo ===========================================

pause
