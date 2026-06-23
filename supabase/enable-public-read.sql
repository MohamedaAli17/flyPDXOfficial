-- Run in Supabase → SQL Editor
-- Your app uses the anon key, which needs permission to READ concessions.

ALTER TABLE public.concessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access on concessions" ON public.concessions;

CREATE POLICY "Allow public read access on concessions"
ON public.concessions
FOR SELECT
TO anon, authenticated
USING (true);
