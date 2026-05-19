-- Ensure buckets exist and are public
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
  ('chat-media', 'chat-media', true, 52428800, ARRAY['image/jpeg','image/png','image/webp','image/gif','video/mp4','application/pdf']),
  ('voice-notes', 'voice-notes', true, 10485760, ARRAY['audio/m4a','audio/mp4','audio/mpeg','audio/wav','audio/webm']),
  ('stories', 'stories', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','video/mp4'])
ON CONFLICT (id) DO UPDATE SET public = true;

-- Update buckets to make absolutely sure they are public
UPDATE storage.buckets SET public = true WHERE id IN ('avatars', 'chat-media', 'voice-notes', 'stories');

-- Drop existing storage policies
DROP POLICY IF EXISTS "Public read all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public insert all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public update all buckets" ON storage.objects;
DROP POLICY IF EXISTS "Public delete all buckets" ON storage.objects;

-- Create robust public storage policies
CREATE POLICY "Public read all buckets" ON storage.objects FOR SELECT USING (bucket_id IN ('avatars', 'chat-media', 'voice-notes', 'stories'));
CREATE POLICY "Public insert all buckets" ON storage.objects FOR INSERT WITH CHECK (bucket_id IN ('avatars', 'chat-media', 'voice-notes', 'stories'));
CREATE POLICY "Public update all buckets" ON storage.objects FOR UPDATE USING (bucket_id IN ('avatars', 'chat-media', 'voice-notes', 'stories'));
CREATE POLICY "Public delete all buckets" ON storage.objects FOR DELETE USING (bucket_id IN ('avatars', 'chat-media', 'voice-notes', 'stories'));
