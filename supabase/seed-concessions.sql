-- Run this in Supabase: SQL Editor → New query → Run
-- Your table columns: id, name, category, tags (text[]), image_url, website, status

INSERT INTO public.concessions (name, category, tags, status) VALUES
  ('Rose City Roasters', 'Coffee', ARRAY['LOCAL'], 'open'),
  ('Bridgetown Bagels', 'Quick Bites', ARRAY['FAST'], 'open'),
  ('Mt. Tabor Tacos', 'Local Eats', ARRAY['FAVORITE'], 'open'),
  ('Cascade Brewhouse', 'Local Eats', ARRAY['SIT-DOWN'], 'open'),
  ('Pendleton Provisions', 'Shops', ARRAY['GIFTS'], 'open'),
  ('Stumptown-Style Coffee', 'Coffee', ARRAY['LOCAL'], 'open');
