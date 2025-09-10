# AI Syllabus Question Relevancy Analyzer

A comprehensive web application that uses advanced AI and semantic analysis to determine the relevancy of academic questions against syllabus content. The system supports both text input and PDF uploads, with multi-module analysis and intelligent feedback collection.

## Features

### 🧠 AI-Powered Analysis
- **Semantic Understanding**: Uses Sentence-BERT embeddings for deep semantic analysis
- **Multi-Module Detection**: Automatically extracts and analyzes different syllabus modules
- **Relevancy Scoring**: Provides detailed similarity scores with configurable thresholds
- **Key Highlights**: Extracts important keywords and concepts for explainable AI

### 📄 File Support
- **PDF Processing**: Upload and extract text from PDF syllabi
- **Text Input**: Direct text input with real-time processing
- **Multiple Formats**: Support for various document formats

### 💾 Data Management
- **Supabase Integration**: Cloud database for storing analysis results
- **Analysis History**: Track and revisit previous analyses
- **User Feedback**: Collect and store user feedback for continuous improvement
- **Export Functionality**: Download results as CSV files

### 🎨 Modern UI/UX
- **Responsive Design**: Works seamlessly across all devices
- **Real-time Updates**: Live progress indicators and status updates
- **Interactive Tables**: Sortable and filterable results display
- **Gradient Design**: Beautiful, modern interface with smooth animations

## Technology Stack

### Frontend
- **React 18** with JavaScript (converted from TypeScript)
- **Tailwind CSS** for styling
- **shadcn/ui** component library
- **Vite** for fast development and building

### Backend
- **Flask** (Python) REST API
- **Sentence Transformers** for AI embeddings
- **PyPDF2** for PDF text extraction
- **NLTK** for natural language processing
- **scikit-learn** for similarity calculations

### Database
- **Supabase** (PostgreSQL) for data storage
- **Row Level Security** for data protection
- **Real-time subscriptions** support

## Installation & Setup

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+
- Supabase account

### Frontend Setup

1. **Install dependencies**:
```bash
npm install
```

2. **Environment Configuration**:
```bash
cp .env.example .env
```
Edit `.env` with your Supabase credentials:
```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:5000
```

3. **Start development server**:
```bash
npm run dev
```

### Backend Setup

1. **Navigate to backend directory**:
```bash
cd backend
```

2. **Create virtual environment**:
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. **Install Python dependencies**:
```bash
pip install -r requirements.txt
```

4. **Start Flask server**:
```bash
python run.py
```

### Database Setup

1. **Create Supabase project** at [supabase.com](https://supabase.com)

2. **Run migrations**:
   - Copy the SQL from `supabase/migrations/create_analysis_tables.sql`
   - Execute in your Supabase SQL editor

3. **Configure RLS policies** as needed for your security requirements

## API Endpoints

### Backend Flask API

- `GET /health` - Health check
- `POST /upload-pdf` - Upload and extract text from PDF
- `POST /extract-modules` - Extract modules from syllabus text
- `POST /analyze` - Analyze questions against syllabus

### Request/Response Examples

**Analyze Questions**:
```json
POST /analyze
{
  "syllabus_text": "Course content...",
  "questions": ["Question 1?", "Question 2?"],
  "threshold": 0.75
}
```

**Response**:
```json
{
  "analysis_results": [
    {
      "question": "Question 1?",
      "module_results": [
        {
          "module_index": 0,
          "module_name": "Module 1",
          "score": 0.85,
          "is_relevant": true,
          "highlights": ["keyword1", "keyword2"]
        }
      ],
      "relevant_modules": ["Module 1"]
    }
  ],
  "modules": ["Module 1 content...", "Module 2 content..."],
  "total_questions": 1,
  "threshold": 0.75
}
```

## Database Schema

### analysis_results
- `id`: UUID primary key
- `syllabus_text`: Full syllabus content
- `questions`: Array of questions analyzed
- `threshold`: Relevancy threshold used
- `results`: Complete analysis results (JSON)
- `modules`: Extracted modules (JSON)
- `user_id`: Optional user identifier
- `created_at`, `updated_at`: Timestamps

### user_feedback
- `id`: UUID primary key
- `question_index`, `module_index`: Reference indices
- `feedback`: 'relevant' or 'not-relevant'
- `question_text`, `module_name`: Text references
- `analysis_id`: Foreign key to analysis_results
- `created_at`: Timestamp

## Usage Guide

### Basic Analysis Flow

1. **Upload Content**: Either upload a PDF syllabus or paste text content
2. **Extract Modules**: Click "Extract Modules" to automatically detect syllabus sections
3. **Add Questions**: Enter questions to analyze (one per line)
4. **Set Threshold**: Adjust the relevancy threshold (0.1 - 1.0)
5. **Analyze**: Click "Analyze Questions" to process
6. **Review Results**: Examine scores, highlights, and relevancy indicators
7. **Provide Feedback**: Use thumbs up/down to improve future analyses
8. **Export**: Download results as CSV for further analysis

### Advanced Features

- **History**: Access previous analyses from the History button
- **Batch Processing**: Analyze multiple questions simultaneously
- **Module-wise Analysis**: See detailed breakdown by syllabus modules
- **Feedback Loop**: Contribute to model improvement through feedback

## Deployment

### Frontend (Vercel/Netlify)
```bash
npm run build
# Deploy dist/ folder
```

### Backend (Heroku/Railway/DigitalOcean)
```bash
# Set environment variables
# Deploy backend/ folder with requirements.txt
```

### Environment Variables for Production
```env
FLASK_HOST=0.0.0.0
FLASK_PORT=5000
FLASK_DEBUG=False
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Performance Considerations

- **Model Loading**: The sentence transformer model loads on startup (~1-2 seconds)
- **Batch Processing**: Questions are processed in batches for efficiency
- **Caching**: Consider implementing Redis for production caching
- **Rate Limiting**: Add rate limiting for production API usage

## Security Notes

- **RLS Policies**: Currently set to public access - restrict for production
- **Input Validation**: All inputs are validated and sanitized
- **File Upload**: Limited to 16MB with type checking
- **CORS**: Configured for development - adjust for production domains

## Troubleshooting

### Common Issues

1. **Model Loading Errors**: Ensure sufficient memory and internet connection
2. **PDF Extraction Issues**: Some PDFs may have complex formatting
3. **CORS Errors**: Check backend URL configuration
4. **Database Connection**: Verify Supabase credentials and network access

### Debug Mode
Set `FLASK_DEBUG=True` for detailed error messages and auto-reload.

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review API documentation
3. Create an issue on GitHub
4. Contact the development team

---

Built with ❤️ using modern web technologies and AI.