-- ==========================================
-- SODALA QUIZ SYSTEM - Full Schema
-- Run this entire block in Supabase SQL Editor
-- ==========================================

-- 1. Drop old tables if they exist (clean slate)
DROP TABLE IF EXISTS public.quiz_scores CASCADE;
DROP TABLE IF EXISTS public.quiz_questions CASCADE;
DROP TABLE IF EXISTS public.quiz_sessions CASCADE;

-- 2. Create Questions Table
CREATE TABLE public.quiz_questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question TEXT NOT NULL,
  options JSONB NOT NULL,       -- Stored as JSON array: ["Option A", "Option B", "Option C", "Option D"]
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Quiz Sessions (tracks each user's quiz attempt)
CREATE TABLE public.quiz_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  current_question_index INTEGER DEFAULT 0,
  score INTEGER DEFAULT 0,
  total_questions INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- 4. Create Scores Table
CREATE TABLE public.quiz_scores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  percentage NUMERIC(5,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Enable Row Level Security
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_scores ENABLE ROW LEVEL SECURITY;

-- 6. Allow All Policies (for development)
CREATE POLICY "quiz_questions_all" ON public.quiz_questions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "quiz_sessions_all" ON public.quiz_sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "quiz_scores_all" ON public.quiz_scores FOR ALL USING (true) WITH CHECK (true);

-- 7. Enable Realtime for quiz tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_questions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_sessions;

-- 8. Insert Example Questions (same style as CEG Quiz)
INSERT INTO public.quiz_questions (question, options, correct_index, is_active) VALUES
(
  'What does "CPU" stand for in computer science?',
  '["Central Processing Unit", "Computer Personal Unit", "Central Program Utility", "Control Processing Unit"]',
  0, true
),
(
  'Which data structure uses LIFO (Last In, First Out)?',
  '["Queue", "Stack", "Array", "Linked List"]',
  1, true
),
(
  'What is the output of: print(type([])) in Python?',
  '["<class ''dict''>", "<class ''tuple''>", "<class ''list''>", "<class ''set''>"]',
  2, true
),
(
  'In SQL, which clause is used to filter records?',
  '["ORDER BY", "GROUP BY", "WHERE", "HAVING"]',
  2, true
),
(
  'Which of the following is NOT a JavaScript framework?',
  '["React", "Angular", "Django", "Vue"]',
  2, true
);

-- Done! ✅
SELECT 'Quiz schema created successfully with 5 sample questions!' AS result;
