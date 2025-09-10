// Supabase client configuration
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database operations
export const saveAnalysisResult = async (analysisData) => {
  try {
    const { data, error } = await supabase
      .from('analysis_results')
      .insert([analysisData])
      .select()
    
    if (error) throw error
    return data[0]
  } catch (error) {
    console.error('Error saving analysis:', error)
    throw error
  }
}

export const getAnalysisHistory = async (userId = null) => {
  try {
    let query = supabase
      .from('analysis_results')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (userId) {
      query = query.eq('user_id', userId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data
  } catch (error) {
    console.error('Error fetching analysis history:', error)
    throw error
  }
}

export const saveFeedback = async (feedbackData) => {
  try {
    const { data, error } = await supabase
      .from('user_feedback')
      .insert([feedbackData])
      .select()
    
    if (error) throw error
    return data[0]
  } catch (error) {
    console.error('Error saving feedback:', error)
    throw error
  }
}