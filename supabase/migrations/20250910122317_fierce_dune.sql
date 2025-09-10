/*
  # Create Analysis Tables

  1. New Tables
    - `analysis_results`
      - `id` (uuid, primary key)
      - `syllabus_text` (text)
      - `questions` (jsonb array)
      - `threshold` (numeric)
      - `results` (jsonb)
      - `modules` (jsonb array)
      - `user_id` (uuid, optional for future user system)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
    
    - `user_feedback`
      - `id` (uuid, primary key)
      - `question_index` (integer)
      - `module_index` (integer)
      - `feedback` (text)
      - `question_text` (text)
      - `module_name` (text)
      - `analysis_id` (uuid, foreign key)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on both tables
    - Add policies for public access (can be restricted later)
*/

-- Create analysis_results table
CREATE TABLE IF NOT EXISTS analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  syllabus_text text NOT NULL,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  threshold numeric NOT NULL DEFAULT 0.75,
  results jsonb NOT NULL DEFAULT '{}'::jsonb,
  modules jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_id uuid DEFAULT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create user_feedback table
CREATE TABLE IF NOT EXISTS user_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_index integer NOT NULL,
  module_index integer NOT NULL,
  feedback text NOT NULL CHECK (feedback IN ('relevant', 'not-relevant')),
  question_text text NOT NULL,
  module_name text NOT NULL,
  analysis_id uuid REFERENCES analysis_results(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (can be restricted later)
CREATE POLICY "Allow public read access to analysis_results"
  ON analysis_results
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert to analysis_results"
  ON analysis_results
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public read access to user_feedback"
  ON user_feedback
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert to user_feedback"
  ON user_feedback
  FOR INSERT
  TO public
  WITH CHECK (true);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_analysis_results_created_at ON analysis_results(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_results_user_id ON analysis_results(user_id);
CREATE INDEX IF NOT EXISTS idx_user_feedback_analysis_id ON user_feedback(analysis_id);
CREATE INDEX IF NOT EXISTS idx_user_feedback_created_at ON user_feedback(created_at DESC);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for updated_at
CREATE TRIGGER update_analysis_results_updated_at
    BEFORE UPDATE ON analysis_results
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();