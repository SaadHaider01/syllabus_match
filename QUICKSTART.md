# Quick Start Guide

## 🚀 Get Started in 3 Steps

### Step 1: Setup Backend (One-time setup)

**Linux/Mac:**
```bash
./setup-backend.sh
```

**Windows:**
```bash
setup-backend.bat
```

This installs Python dependencies and creates a virtual environment.

---

### Step 2: Start Backend Server

**Linux/Mac:**
```bash
./start-backend.sh
```

**Windows:**
```bash
start-backend.bat
```

**Important**: Keep this terminal window open! The backend must stay running.

On first run, the AI model (90MB) downloads automatically (1-2 minutes).

Wait for: `Model loaded successfully` and `Running on http://0.0.0.0:5000`

---

### Step 3: Start Frontend (New Terminal)

Open a **new terminal** and run:

```bash
npm install
npm run dev
```

Frontend will open at: **http://localhost:5173**

---

## ✅ You're Ready!

### Using the App:

1. **Load Model** → Click "Load Model" button (wait for success)
2. **Upload Syllabus** → Upload PDF or paste text
3. **Upload Questions** → Upload file or type questions
4. **Start Analysis** → Click "Start Analysis"
5. **View Results** → See similarity scores and export CSV

---

## 📋 Checklist

- [ ] Backend running on port 5000
- [ ] Frontend running on port 5173
- [ ] Model loaded successfully
- [ ] Syllabus uploaded
- [ ] Questions entered

---

## ⚠️ Troubleshooting

**Backend won't start?**
```bash
cd backend
pip install -r requirements.txt
```

**Frontend errors?**
```bash
npm install
```

**Can't connect to backend?**
- Ensure backend terminal is still running
- Check: http://localhost:5000/health

---

For detailed documentation, see [SETUP.md](./SETUP.md)
