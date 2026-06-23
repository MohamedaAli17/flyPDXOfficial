-- Run this entire file in Supabase → SQL Editor (project: iuvnjxfyoebyhchmzeox)
-- Fixes: "new row violates row-level security policy for table pdx_flights"
-- The app uses the anon key to cache FlightStats data for other users.

ALTER TABLE public.pdx_flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdx_flight_details ENABLE ROW LEVEL SECURITY;

-- Remove any existing policies (including service_role-only ones from Edge Function setup)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('pdx_flights', 'pdx_flight_details')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- pdx_flights: public read + upsert for anon/authenticated
CREATE POLICY "Allow public read on pdx_flights"
ON public.pdx_flights FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Allow public insert on pdx_flights"
ON public.pdx_flights FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Allow public update on pdx_flights"
ON public.pdx_flights FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- pdx_flight_details: public read + upsert for anon/authenticated
CREATE POLICY "Allow public read on pdx_flight_details"
ON public.pdx_flight_details FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Allow public insert on pdx_flight_details"
ON public.pdx_flight_details FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Allow public update on pdx_flight_details"
ON public.pdx_flight_details FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);
