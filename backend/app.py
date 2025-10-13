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

def extract_key_concepts(text):
    """Extract key concepts and technical terms from text"""
    try:
        stop_words = set(stopwords.words('english'))

        # Tokenize
        words = word_tokenize(text.lower())

        # Extract meaningful terms (longer words, technical terms)
        concepts = []
        for word in words:
            word_clean = word.strip(string.punctuation)
            # Keep technical terms (capitalized, compound words, longer words)
            if (len(word_clean) > 4 and
                word_clean not in stop_words and
                word_clean.isalpha()):
                concepts.append(word_clean)

        # Also extract noun phrases and key terms
        # Find capitalized sequences (likely important terms)
        cap_pattern = r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b'
        capitalized_terms = re.findall(cap_pattern, text)

        for term in capitalized_terms:
            term_clean = term.lower()
            if term_clean not in concepts:
                concepts.append(term_clean)

        return concepts
    except Exception as e:
        logger.error(f"Error extracting key concepts: {e}")
        return []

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

def compute_enhanced_similarity(question_text, question_embedding, module_text, module_embedding):
    """Compute enhanced similarity using embeddings + keyword matching + concept overlap"""
    try:
        # 1. Semantic similarity from embeddings (base score)
        semantic_sim = cosine_similarity([question_embedding], [module_embedding])[0][0]

        # 2. Keyword matching boost
        stop_words = set(stopwords.words('english'))
        question_words = set([
            w.lower().strip(string.punctuation)
            for w in word_tokenize(question_text)
            if w.lower() not in stop_words and len(w) > 3
        ])
        module_words = set([
            w.lower().strip(string.punctuation)
            for w in word_tokenize(module_text)
            if w.lower() not in stop_words and len(w) > 3
        ])

        # Calculate keyword overlap
        if len(question_words) > 0:
            keyword_overlap = len(question_words.intersection(module_words)) / len(question_words)
        else:
            keyword_overlap = 0.0

        # 3. Extract and match key concepts
        question_concepts = extract_key_concepts(question_text)
        module_concepts = extract_key_concepts(module_text)

        concept_overlap = 0.0
        if len(question_concepts) > 0:
            question_concept_set = set(question_concepts)
            module_concept_set = set(module_concepts)

            # Exact matches
            exact_matches = len(question_concept_set.intersection(module_concept_set))

            # Partial matches (substring matching for related terms)
            partial_matches = 0
            for q_concept in question_concept_set:
                for m_concept in module_concept_set:
                    if (q_concept in m_concept or m_concept in q_concept) and q_concept != m_concept:
                        partial_matches += 0.5
                        break

            concept_overlap = (exact_matches + partial_matches) / len(question_concepts)

        # 4. Combine scores with weighted formula
        # Semantic similarity: 50%, Keyword overlap: 30%, Concept overlap: 20%
        final_score = (
            semantic_sim * 0.50 +
            keyword_overlap * 0.30 +
            concept_overlap * 0.20
        )

        # Boost score if there are strong keyword matches
        if keyword_overlap > 0.3:
            final_score = min(final_score * 1.15, 1.0)

        logger.debug(f"Scores - Semantic: {semantic_sim:.3f}, Keyword: {keyword_overlap:.3f}, Concept: {concept_overlap:.3f}, Final: {final_score:.3f}")

        return float(final_score)

    except Exception as e:
        logger.error(f"Error computing enhanced similarity: {e}")
        return float(semantic_sim) if 'semantic_sim' in locals() else 0.0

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

            # Analyze each module with enhanced similarity
            module_results = []
            relevant_modules = []

            for i, (module, module_embedding) in enumerate(zip(modules, module_embeddings)):
                # Use enhanced similarity computation
                similarity = compute_enhanced_similarity(
                    question, question_embedding,
                    module, module_embedding
                )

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