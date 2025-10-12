#!/bin/bash

echo "==========================================="
echo "Starting AI Syllabus Analyzer Backend"
echo "==========================================="
echo ""

cd backend

if [ ! -d "venv" ]; then
    echo "⚠️  Virtual environment not found!"
    echo "Please run setup first: ./setup-backend.sh"
    exit 1
fi

echo "Activating virtual environment..."
source venv/bin/activate

echo "Starting Flask backend server..."
echo ""
echo "Backend will run on: http://localhost:5000"
echo ""
echo "Note: On first run, the AI model (90MB) will download automatically."
echo "This takes 1-2 minutes and only happens once."
echo ""
echo "Press Ctrl+C to stop the server"
echo "==========================================="
echo ""

python app.py
