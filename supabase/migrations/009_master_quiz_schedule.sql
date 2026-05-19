-- ==============================================================
-- SODALA MASTER SQL v2 — QUIZ + SCHEDULE + BROADCAST + AUTO-DELETE
-- Paste ALL of this into Supabase SQL Editor → Click Run
-- ==============================================================

-- ── STEP 1: Add columns to existing tables ─────────────────────

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS birthday TEXT;

-- Auto-delete: store expiry timestamp per message
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT NULL;

-- ── STEP 2: Drop & recreate quiz tables ────────────────────────

DROP TABLE IF EXISTS public.quiz_scores CASCADE;
DROP TABLE IF EXISTS public.quiz_sessions CASCADE;
DROP TABLE IF EXISTS public.quiz_questions CASCADE;
DROP TABLE IF EXISTS public.quiz_tests CASCADE;

CREATE TABLE public.quiz_tests (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  test_name        TEXT NOT NULL,
  timer_per_question INTEGER DEFAULT 30,
  random_count     INTEGER DEFAULT 0,
  marks_correct    NUMERIC DEFAULT 1,
  marks_wrong      NUMERIC DEFAULT 0,
  is_one_time      BOOLEAN DEFAULT false,
  is_active        BOOLEAN DEFAULT false,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.quiz_questions (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  test_id       UUID REFERENCES public.quiz_tests(id) ON DELETE CASCADE,
  question      TEXT NOT NULL,
  options       JSONB NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  is_active     BOOLEAN DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.quiz_scores (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  test_id         UUID REFERENCES public.quiz_tests(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES public.users(id) ON DELETE CASCADE,
  score           NUMERIC NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct         INTEGER NOT NULL DEFAULT 0,
  wrong           INTEGER NOT NULL DEFAULT 0,
  percentage      NUMERIC(5,2),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── STEP 3: Drop & recreate scheduled_messages ─────────────────

DROP TABLE IF EXISTS public.scheduled_messages CASCADE;

CREATE TABLE public.scheduled_messages (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id       UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content         TEXT NOT NULL,
  scheduled_at    TIMESTAMPTZ NOT NULL,
  label           TEXT DEFAULT 'Reminder',
  status          TEXT DEFAULT 'pending' CHECK (status IN ('pending','sent','cancelled')),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── STEP 4: Broadcast Schedule Messages ────────────────────────
-- Allows admin to schedule one message → all users get it

DROP TABLE IF EXISTS public.broadcast_schedules CASCADE;

CREATE TABLE public.broadcast_schedules (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id    UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content      TEXT NOT NULL,
  label        TEXT DEFAULT 'Broadcast',
  scheduled_at TIMESTAMPTZ NOT NULL,
  status       TEXT DEFAULT 'pending' CHECK (status IN ('pending','sent','cancelled')),
  sent_count   INTEGER DEFAULT 0,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── STEP 5: Row Level Security ─────────────────────────────────

ALTER TABLE public.quiz_tests           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_scores          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_messages   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_schedules  ENABLE ROW LEVEL SECURITY;

-- Open policies (dev mode)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'quiz_tests_all') THEN
    CREATE POLICY "quiz_tests_all" ON public.quiz_tests FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'quiz_questions_all') THEN
    CREATE POLICY "quiz_questions_all" ON public.quiz_questions FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'quiz_scores_all') THEN
    CREATE POLICY "quiz_scores_all" ON public.quiz_scores FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'scheduled_messages_all') THEN
    CREATE POLICY "scheduled_messages_all" ON public.scheduled_messages FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'broadcast_schedules_all') THEN
    CREATE POLICY "broadcast_schedules_all" ON public.broadcast_schedules FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- ── STEP 6: Realtime ───────────────────────────────────────────

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_tests;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_questions;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_scores;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.scheduled_messages;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcast_schedules;
EXCEPTION WHEN others THEN NULL; END $$;

-- ── STEP 7: Create voice-messages storage bucket ────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('voice-messages', 'voice-messages', true)
ON CONFLICT (id) DO NOTHING;

-- Allow all to read/write voice messages (dev mode)
DO $$ BEGIN
  INSERT INTO storage.policies (name, bucket_id, definition, check_expression, command)
  VALUES ('voice_public_all', 'voice-messages', 'true', 'true', 'ALL');
EXCEPTION WHEN others THEN NULL; END $$;

-- ── DONE ───────────────────────────────────────────────────────
SELECT 'Sodala DB setup complete! All tables ready.' AS status;
