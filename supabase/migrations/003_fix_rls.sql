-- Enable RLS explicitly for all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.typing_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

-- Drop existing public policies if they exist (to avoid errors)
DROP POLICY IF EXISTS "public_access" ON public.users;
DROP POLICY IF EXISTS "public_access" ON public.conversations;
DROP POLICY IF EXISTS "public_access" ON public.conversation_participants;
DROP POLICY IF EXISTS "public_access" ON public.messages;
DROP POLICY IF EXISTS "public_access" ON public.stories;
DROP POLICY IF EXISTS "public_access" ON public.story_views;
DROP POLICY IF EXISTS "public_access" ON public.typing_indicators;
DROP POLICY IF EXISTS "public_access" ON public.blocked_users;

-- Create policies that allow ALL actions for everyone (public access)
CREATE POLICY "public_access" ON public.users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.conversations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.conversation_participants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.stories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.story_views FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.typing_indicators FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON public.blocked_users FOR ALL USING (true) WITH CHECK (true);
