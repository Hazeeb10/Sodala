-- Run this command to refresh the Supabase API schema cache.
-- This fixes the "Could not find the table 'public.users' in the schema cache" error!
NOTIFY pgrst, reload_schema;
