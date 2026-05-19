-- ==========================================
-- SODALA AI QUIZ SHARING SYSTEM
-- Run this in Supabase SQL Editor
-- ==========================================

-- 1. Create AI-Generated Quizzes Table
CREATE TABLE IF NOT EXISTS public.ai_quizzes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  description TEXT,
  questions JSONB NOT NULL, -- Array of quiz questions with format: [{ question, options, correct_index }, ...]
  is_shared BOOLEAN DEFAULT false,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Quiz Sharing Table (who shared with whom)
CREATE TABLE IF NOT EXISTS public.quiz_shares (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID REFERENCES public.ai_quizzes(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  recipient_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  shared_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Quiz Attempts Table (track user answers)
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID REFERENCES public.ai_quizzes(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  answers JSONB NOT NULL, -- Array of selected indices: [0, 2, 1, 3, ...]
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  percentage NUMERIC(5,2),
  completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Enable Row Level Security
ALTER TABLE public.ai_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for ai_quizzes
CREATE POLICY "anyone_can_view_public_quizzes" ON public.ai_quizzes
  FOR SELECT USING (is_public = true);

CREATE POLICY "users_can_view_own_quizzes" ON public.ai_quizzes
  FOR SELECT USING (creator_id = auth.uid());

CREATE POLICY "users_can_create_quizzes" ON public.ai_quizzes
  FOR INSERT WITH CHECK (creator_id = auth.uid());

CREATE POLICY "users_can_update_own_quizzes" ON public.ai_quizzes
  FOR UPDATE USING (creator_id = auth.uid());

CREATE POLICY "users_can_delete_own_quizzes" ON public.ai_quizzes
  FOR DELETE USING (creator_id = auth.uid());

-- 6. RLS Policies for quiz_shares
CREATE POLICY "users_can_view_shares" ON public.quiz_shares
  FOR SELECT USING (sender_id = auth.uid() OR recipient_id = auth.uid());

CREATE POLICY "users_can_share_quizzes" ON public.quiz_shares
  FOR INSERT WITH CHECK (sender_id = auth.uid());

-- 7. RLS Policies for quiz_attempts
CREATE POLICY "users_can_view_own_attempts" ON public.quiz_attempts
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "users_can_create_attempts" ON public.quiz_attempts
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- 8. Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.ai_quizzes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_shares;
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_attempts;

-- Done! ✅
SELECT 'AI Quiz Sharing system created successfully!' AS result;
