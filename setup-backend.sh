#!/bin/bash

echo "==========================================="
echo "AI Syllabus Analyzer - Backend Setup"
echo "==========================================="
echo ""

cd backend

echo "Step 1: Creating Python virtual environment..."
python3 -m venv venv

if [ $? -ne 0 ]; then
    echo "❌ Failed to create virtual environment"
    echo "Please ensure Python 3 is installed: python3 --version"
    exit 1
fi

echo "✓ Virtual environment created"
echo ""

echo "Step 2: Activating virtual environment..."
source venv/bin/activate

if [ $? -ne 0 ]; then
    echo "❌ Failed to activate virtual environment"
    exit 1
fi

echo "✓ Virtual environment activated"
echo ""

echo "Step 3: Installing Python dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✓ Dependencies installed successfully"
echo ""

echo "==========================================="
echo "✓ Backend Setup Complete!"
echo "==========================================="
echo ""
echo "To start the backend server:"
echo "  1. cd backend"
echo "  2. source venv/bin/activate"
echo "  3. python app.py"
echo ""
echo "OR use the provided run script:"
echo "  python backend/run.py"
echo ""
echo "Note: The AI model (90MB) will download automatically on first run"
echo "==========================================="
