from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import logging
from werkzeug.utils import secure_filename
import PyPDF2
import io
import re
from sentence_transformers import SentenceTransformer
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize, sent_tokenize
import string

# Download required NLTK data
try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    nltk.download('punkt')

try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords')

app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'txt'}
MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max file size

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

# Create upload folder if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Initialize the sentence transformer model
model = None

def load_model():
    """Load the sentence transformer model"""
    global model
    try:
        model = SentenceTransformer('all-MiniLM-L6-v2')
        logger.info("Model loaded successfully")
    except Exception as e:
        logger.error(f"Error loading model: {e}")
        raise

def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def extract_text_from_pdf(file_stream):
    """Extract text from PDF file"""
    try:
        pdf_reader = PyPDF2.PdfReader(file_stream)
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() + "\n"
        return text.strip()
    except Exception as e:
        logger.error(f"Error extracting text from PDF: {e}")
        raise

def preprocess_text(text):
    """Clean and preprocess text"""
    # Remove extra whitespace and normalize
    text = re.sub(r'\s+', ' ', text.strip())
    # Remove special characters but keep basic punctuation
    text = re.sub(r'[^\w\s.,!?;:-]', '', text)
    return text

def extract_modules(syllabus_text):
    """Extract modules/sections from syllabus text"""
    try:
        # Clean the text first
        clean_text = preprocess_text(syllabus_text)
        
        # Multiple patterns to detect modules
        patterns = [
            r'(?:^|\n)\s*(?:module|chapter|unit|section|part)\s*[0-9]+[:\s].*?(?=(?:^|\n)\s*(?:module|chapter|unit|section|part)\s*[0-9]+|$)',
            r'(?:^|\n)\s*[0-9]+\.\s*[A-Z][^.\n]{10,}.*?(?=(?:^|\n)\s*[0-9]+\.|$)',
            r'(?:^|\n)\s*[A-Z][^.\n]{20,}.*?(?=(?:^|\n)\s*[A-Z][^.\n]{20,}|$)'
        ]
        
        modules = []
        
        # Try each pattern
        for pattern in patterns:
            matches = re.findall(pattern, clean_text, re.MULTILINE | re.DOTALL | re.IGNORECASE)
            if matches and len(matches) > 1:
                modules = [match.strip() for match in matches if len(match.strip()) > 50]
                break
        
        # Fallback: split by paragraphs
        if not modules:
            paragraphs = [p.strip() for p in clean_text.split('\n\n') if len(p.strip()) > 100]
            modules = paragraphs[:10]  # Limit to 10 modules max
        
        # Ensure we have at least one module
        if not modules:
            modules = [clean_text]
        
        logger.info(f"Extracted {len(modules)} modules")
        return modules
        
    except Exception as e:
        logger.error(f"Error extracting modules: {e}")
        return [syllabus_text]  # Return original text as single module

def compute_similarity_scores(question_embedding, module_embeddings):
    """Compute cosine similarity between question and modules"""
    try:
        similarities = cosine_similarity([question_embedding], module_embeddings)[0]
        return similarities.tolist()
    except Exception as e:
        logger.error(f"Error computing similarities: {e}")
        return [0.0] * len(module_embeddings)

def extract_highlights(module_text, question_text, max_highlights=5):
    """Extract key highlights/keywords from module that relate to question"""
    try:
        # Get stopwords
        stop_words = set(stopwords.words('english'))
        
        # Tokenize and clean
        module_words = [word.lower().strip(string.punctuation) 
                       for word in word_tokenize(module_text) 
                       if word.lower() not in stop_words and len(word) > 3]
        
        question_words = [word.lower().strip(string.punctuation) 
                         for word in word_tokenize(question_text) 
                         if word.lower() not in stop_words and len(word) > 3]
        
        # Find common and related words
        highlights = []
        
        # Direct matches
        for q_word in question_words:
            for m_word in module_words:
                if q_word in m_word or m_word in q_word:
                    if m_word not in highlights:
                        highlights.append(m_word)
        
        # If not enough highlights, add important module words
        if len(highlights) < max_highlights:
            # Get word frequency
            word_freq = {}
            for word in module_words:
                word_freq[word] = word_freq.get(word, 0) + 1
            
            # Sort by frequency and add top words
            sorted_words = sorted(word_freq.items(), key=lambda x: x[1], reverse=True)
            for word, freq in sorted_words:
                if word not in highlights and len(highlights) < max_highlights:
                    highlights.append(word)
        
        return highlights[:max_highlights]
        
    except Exception as e:
        logger.error(f"Error extracting highlights: {e}")
        return []

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({"status": "healthy", "model_loaded": model is not None})

@app.route('/upload-pdf', methods=['POST'])
def upload_pdf():
    """Upload and extract text from PDF"""
    try:
        if 'file' not in request.files:
            return jsonify({"error": "No file provided"}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        if not allowed_file(file.filename):
            return jsonify({"error": "Invalid file type. Only PDF and TXT files are allowed"}), 400
        
        if file.content_length > app.config['MAX_CONTENT_LENGTH']:
            return jsonify({"error": "File too large"}), 413
        
        # Extract text based on file type
        if file.filename.lower().endswith('.pdf'):
            text = extract_text_from_pdf(io.BytesIO(file.read()))
        else:
            text = file.read().decode('utf-8')
        
        if not text.strip():
            return jsonify({"error": "No text could be extracted from the file"}), 400
        
        return jsonify({
            "text": text,
            "filename": secure_filename(file.filename),
            "length": len(text)
        })
        
    except Exception as e:
        logger.error(f"Error in upload_pdf: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/extract-modules', methods=['POST'])
def extract_modules_endpoint():
    """Extract modules from syllabus text"""
    try:
        data = request.get_json()
        if not data or 'syllabus_text' not in data:
            return jsonify({"error": "Syllabus text is required"}), 400
        
        syllabus_text = data['syllabus_text']
        if not syllabus_text.strip():
            return jsonify({"error": "Syllabus text cannot be empty"}), 400
        
        modules = extract_modules(syllabus_text)
        
        return jsonify({
            "modules": modules,
            "count": len(modules)
        })
        
    except Exception as e:
        logger.error(f"Error in extract_modules: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/analyze', methods=['POST'])
def analyze_questions():
    """Analyze questions against syllabus modules"""
    try:
        if model is None:
            return jsonify({"error": "Model not loaded"}), 500
        
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided"}), 400
        
        required_fields = ['syllabus_text', 'questions']
        for field in required_fields:
            if field not in data:
                return jsonify({"error": f"Missing required field: {field}"}), 400
        
        syllabus_text = data['syllabus_text']
        questions = data['questions']
        threshold = data.get('threshold', 0.75)
        
        if not syllabus_text.strip():
            return jsonify({"error": "Syllabus text cannot be empty"}), 400
        
        if not questions or not isinstance(questions, list):
            return jsonify({"error": "Questions must be a non-empty list"}), 400
        
        # Extract modules
        modules = extract_modules(syllabus_text)
        logger.info(f"Processing {len(questions)} questions against {len(modules)} modules")
        
        # Generate embeddings for modules
        module_embeddings = model.encode(modules)
        
        analysis_results = []
        
        for question in questions:
            if not question.strip():
                continue
                
            # Generate embedding for question
            question_embedding = model.encode([question])[0]
            
            # Compute similarities
            similarities = compute_similarity_scores(question_embedding, module_embeddings)
            
            # Analyze each module
            module_results = []
            relevant_modules = []
            
            for i, (module, similarity) in enumerate(zip(modules, similarities)):
                is_relevant = similarity >= threshold
                highlights = extract_highlights(module, question) if is_relevant else []
                
                module_result = {
                    "module_index": i,
                    "module_name": f"Module {i + 1}",
                    "score": float(similarity),
                    "is_relevant": is_relevant,
                    "highlights": highlights
                }
                
                module_results.append(module_result)
                
                if is_relevant:
                    relevant_modules.append(f"Module {i + 1}")
            
            analysis_results.append({
                "question": question,
                "module_results": module_results,
                "relevant_modules": relevant_modules
            })
        
        return jsonify({
            "analysis_results": analysis_results,
            "modules": modules,
            "total_questions": len(analysis_results),
            "threshold": threshold
        })
        
    except Exception as e:
        logger.error(f"Error in analyze_questions: {e}")
        return jsonify({"error": str(e)}), 500

@app.errorhandler(413)
def too_large(e):
    return jsonify({"error": "File too large"}), 413

@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Endpoint not found"}), 404

@app.errorhandler(500)
def internal_error(e):
    return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    try:
        load_model()
        app.run(debug=True, host='0.0.0.0', port=5000)
    except Exception as e:
        logger.error(f"Failed to start application: {e}")