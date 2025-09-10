// API client for Flask backend
import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add request interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data || error.message)
    return Promise.reject(error)
  }
)

export const analyzeQuestions = async (syllabusText, questions, threshold = 0.75) => {
  try {
    const response = await apiClient.post('/analyze', {
      syllabus_text: syllabusText,
      questions: questions,
      threshold: threshold
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Analysis failed')
  }
}

export const uploadPDF = async (file) => {
  try {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await apiClient.post('/upload-pdf', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.error || 'PDF upload failed')
  }
}

export const getModules = async (syllabusText) => {
  try {
    const response = await apiClient.post('/extract-modules', {
      syllabus_text: syllabusText
    })
    return response.data
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Module extraction failed')
  }
}

export default apiClient