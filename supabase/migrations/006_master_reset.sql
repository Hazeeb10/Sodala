-- ==========================================
-- SODALA MASTER RESET & SCHEMA DEPLOYMENT
-- ==========================================
-- This script will completely reset the database and perfectly recreate everything.

-- 1. DROP EXISTING TABLES AND TRIGGERS (To start fresh)
-- Drop tables first so triggers are automatically dropped
DROP TABLE IF EXISTS public.typing_indicators CASCADE;
DROP TABLE IF EXISTS public.messages CASCADE;
DROP TABLE IF EXISTS public.stories CASCADE;
DROP TABLE IF EXISTS public.conversation_participants CASCADE;
DROP TABLE IF EXISTS public.conversations CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- Then drop functions
DROP FUNCTION IF EXISTS public.update_conversation_last_message() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- 2. CREATE TABLES
CREATE TABLE public.users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT DEFAULT 'Hey there! I am using Sodala',
  is_online BOOLEAN DEFAULT true,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  push_token TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  is_group BOOLEAN DEFAULT false,
  group_name TEXT,
  group_avatar TEXT,
  last_message_text TEXT,
  last_message_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.conversation_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  unread_count INTEGER DEFAULT 0,
  UNIQUE(conversation_id, user_id)
);

CREATE TABLE public.messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  sender_name TEXT,
  sender_avatar TEXT,
  content TEXT,
  type TEXT DEFAULT 'text', -- text, image, voice, system
  media_url TEXT,
  reply_to_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  reply_to_content TEXT,
  reply_to_sender TEXT,
  status TEXT DEFAULT 'sent', -- sent, delivered, read
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.typing_indicators (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  is_typing BOOLEAN DEFAULT false,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

CREATE TABLE public.stories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  media_url TEXT NOT NULL,
  type TEXT DEFAULT 'image',
  caption TEXT,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. ENABLE RLS & CREATE FULL ACCESS POLICIES (No restrictions for friend app)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.typing_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow All" ON public.users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All" ON public.conversations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All" ON public.conversation_participants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All" ON public.messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All" ON public.typing_indicators FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow All" ON public.stories FOR ALL USING (true) WITH CHECK (true);

-- 4. CREATE STORAGE BUCKETS AND FULL ACCESS POLICIES
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('avatars', 'avatars', true),
  ('chat-media', 'chat-media', true),
  ('voice-notes', 'voice-notes', true),
  ('stories', 'stories', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public insert all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public update all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public delete all buckets" ON storage.objects;

CREATE POLICY "Public read all buckets" ON storage.objects FOR SELECT USING (true);
CREATE POLICY "Public insert all buckets" ON storage.objects FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update all buckets" ON storage.objects FOR UPDATE USING (true);
CREATE POLICY "Public delete all buckets" ON storage.objects FOR DELETE USING (true);

-- 5. DATABASE TRIGGERS
CREATE OR REPLACE FUNCTION public.update_conversation_last_message()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.type != 'system' THEN
    UPDATE public.conversations
    SET 
      last_message_text = CASE 
        WHEN NEW.type = 'image' THEN '📷 Photo'
        WHEN NEW.type = 'voice' THEN '🎤 Voice note'
        ELSE NEW.content 
      END,
      last_message_time = NEW.created_at
    WHERE id = NEW.conversation_id;

    UPDATE public.conversation_participants
    SET unread_count = unread_count + 1
    WHERE conversation_id = NEW.conversation_id AND user_id != NEW.sender_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_message_insert
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_conversation_last_message();

-- 6. ENABLE REALTIME
-- Drop publication if it exists to reset
DROP PUBLICATION IF EXISTS supabase_realtime;
CREATE PUBLICATION supabase_realtime;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
ALTER PUBLICATION supabase_realtime ADD TABLE public.typing_indicators;

-- 7. RELOAD SCHEMA CACHE (Correct syntax)
NOTIFY pgrst, 'reload schema';
