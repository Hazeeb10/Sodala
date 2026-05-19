-- Scheduled Messages Table
-- Run this in your Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.scheduled_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  label TEXT,                         -- e.g. "Birthday", "Reminder"
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scheduled_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "scheduled_messages_all" ON public.scheduled_messages FOR ALL USING (true) WITH CHECK (true);

-- Allow realtime on scheduled messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.scheduled_messages;

SELECT 'Scheduled messages table created!' AS result;
