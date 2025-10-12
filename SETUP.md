# AI Syllabus Question Relevancy Detector - Complete Setup Guide

## Overview
This application uses AI to analyze academic questions against syllabus content using Sentence-BERT embeddings. It consists of:
- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Flask + Python ML libraries
- **Database**: Supabase (for storing analysis history)

---

## Prerequisites

Before starting, ensure you have installed:
- **Node.js** (v18 or higher)
- **Python** (v3.8 or higher)
- **pip** (Python package manager)

---

## Step 1: Install Dependencies

### Frontend Dependencies
```bash
npm install
```

### Backend Dependencies
```bash
cd backend
pip install -r requirements.txt
```

**Note**: The AI model (`all-MiniLM-L6-v2`) will be automatically downloaded when you first run the backend. This is approximately 90MB and happens only once.

---

## Step 2: Configure Environment Variables

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. The `.env` file should contain:
```
VITE_API_BASE_URL=http://localhost:5000
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Important**: The Supabase credentials are already configured. If needed, you can find them in your Supabase project dashboard.

---

## Step 3: Start the Backend Server

The backend must be started **BEFORE** the frontend.

### Option A: Using the provided script
```bash
python backend/run.py
```

### Option B: Using Flask directly
```bash
cd backend
python app.py
```

The backend will start on **http://localhost:5000**

**First Run**: The AI model will download automatically (90MB). This takes 1-2 minutes depending on your internet speed. Subsequent runs will be instant.

You should see:
```
Model loaded successfully
* Running on http://0.0.0.0:5000
```

---

## Step 4: Start the Frontend (Development Mode)

In a **new terminal window**, while keeping the backend running:

```bash
npm run dev
```

The frontend will start on **http://localhost:5173** (or the next available port)

---

## Step 5: Using the Application

### Workflow:

1. **Load the AI Model**
   - Click "Load Model" button
   - Wait for confirmation toast
   - Status indicator will show "Model Loaded"

2. **Upload or Paste Syllabus**
   - Upload PDF/TXT file, OR
   - Paste syllabus text directly
   - Click "Extract Modules" to identify syllabus sections

3. **Upload or Enter Questions**
   - Upload questions file (PDF/TXT), OR
   - Type/paste questions (one per line)

4. **Configure Analysis**
   - Adjust relevancy threshold slider (default 75%)
   - Higher threshold = stricter matching

5. **Start Analysis**
   - Click "Start Analysis"
   - View detailed results with:
     - Similarity scores per module
     - Relevant/irrelevant classification
     - Key highlights and matching terms
   - Provide feedback using 👍/👎 buttons

6. **Export Results**
   - Click "Export CSV" to download analysis results
   - View history of past analyses

---

## How It Works

### Backend Processing:
1. **Text Extraction**: PDFs are converted to text using PyPDF2
2. **Module Detection**: Syllabus is automatically split into modules/sections
3. **Embedding Generation**: Sentence-BERT generates semantic embeddings
4. **Similarity Computation**: Cosine similarity compares question vs. modules
5. **Highlight Extraction**: NLTK identifies matching keywords

### AI Model:
- **Model**: `all-MiniLM-L6-v2` from sentence-transformers
- **Size**: 90MB
- **Location**: Auto-downloads to `~/.cache/torch/sentence_transformers/`
- **Purpose**: Converts text to 384-dimensional semantic vectors

---

## Production Build

To build the frontend for production:

```bash
npm run build
```

Output files will be in the `dist/` folder.

---

## Troubleshooting

### Backend Won't Start
**Error**: `ModuleNotFoundError: No module named 'flask'`
**Solution**:
```bash
cd backend
pip install -r requirements.txt
```

### Model Download Fails
**Error**: Connection timeout during model download
**Solution**:
- Check internet connection
- Try again (downloads resume automatically)
- Or manually download from: https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2

### Frontend Can't Connect to Backend
**Error**: "Backend not responding"
**Solution**:
1. Verify backend is running on http://localhost:5000
2. Check `VITE_API_BASE_URL` in `.env` file
3. Ensure no firewall is blocking port 5000

### CORS Errors
**Solution**: The backend already has CORS enabled. If you still see errors:
- Restart both frontend and backend
- Clear browser cache

### PDF Upload Fails
**Error**: "No text could be extracted"
**Solution**:
- Ensure PDF is not scanned image (needs text-based PDF)
- Try converting PDF to TXT first
- Check file size (max 16MB)

---

## File Structure

```
project/
├── backend/
│   ├── app.py              # Flask backend with AI logic
│   ├── run.py              # Backend startup script
│   └── requirements.txt     # Python dependencies
├── src/
│   ├── components/
│   │   └── SyllabusAnalyzer.jsx  # Main UI component
│   ├── lib/
│   │   ├── api.js          # Backend API client
│   │   └── supabase.js     # Database client
│   └── main.jsx            # React entry point
├── .env                     # Environment variables
└── package.json            # Node.js dependencies
```

---

## API Endpoints

The backend exposes these REST endpoints:

- `GET /health` - Check if backend and model are loaded
- `POST /upload-pdf` - Extract text from PDF
- `POST /extract-modules` - Split syllabus into modules
- `POST /analyze` - Analyze questions against syllabus

---

## Database

Analysis results are automatically saved to Supabase:
- **Table**: `syllabus_analyses` - Stores complete analysis sessions
- **Table**: `analysis_feedback` - Stores user feedback (👍/👎)

Access via the "History" button to load previous analyses.

---

## Tech Stack

**Frontend**:
- React 18
- Vite (build tool)
- Tailwind CSS + shadcn/ui components
- Axios (HTTP client)
- Lucide React (icons)

**Backend**:
- Flask (web framework)
- Sentence Transformers (AI embeddings)
- PyPDF2 (PDF parsing)
- NLTK (text processing)
- NumPy + scikit-learn (similarity computation)

**Database**:
- Supabase (PostgreSQL)

---

## Performance Notes

- **First Analysis**: 5-10 seconds (model initialization)
- **Subsequent Analyses**: 1-3 seconds
- **Recommended**: Max 50 questions per analysis for optimal performance
- **File Size Limit**: 16MB for uploads

---

## Credits

**B.Tech IT Final Year Project**
AI-powered academic question relevancy assessment using semantic embeddings

For issues or questions, check the troubleshooting section above.
