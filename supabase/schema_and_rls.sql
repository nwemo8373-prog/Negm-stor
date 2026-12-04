-- NEGM STORE — Supabase Storage Buckets & RLS Policies
-- Execute in Supabase Dashboard -> SQL Editor.
-- All 5 buckets allow public READ for store media, while INSERT/UPDATE/DELETE
-- are strictly restricted (no anonymous or regular-user writes).
-- For Firebase Owner uploads, prefer the Cloudflare Worker proxy using a server-side
-- SUPABASE_SERVICE_ROLE_KEY (never exposed in browser JS), or Supabase Auth JWT with owner claim.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('app-icons', 'app-icons', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('app-screenshots', 'app-screenshots', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('game-covers', 'game-covers', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('banners', 'banners', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('tutorial-images', 'tutorial-images', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public Read Access for store visual assets
CREATE POLICY "NEGM Store Public Image Read"
ON storage.objects FOR SELECT
USING (bucket_id IN ('app-icons', 'app-screenshots', 'game-covers', 'banners', 'tutorial-images'));

-- Owner-only Write / Update / Delete via Supabase Auth role or Service Role (Worker)
-- Note: service_role bypasses RLS automatically; this policy blocks all browser anon/regular users.
CREATE POLICY "NEGM Store Owner Insert Only"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id IN ('app-icons', 'app-screenshots', 'game-covers', 'banners', 'tutorial-images')
  AND (auth.jwt() ->> 'email') = 'tiknegm@gmail.com'
  AND COALESCE((auth.jwt() -> 'user_metadata' ->> 'email_verified')::boolean, false) = true
);

CREATE POLICY "NEGM Store Owner Update Only"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id IN ('app-icons', 'app-screenshots', 'game-covers', 'banners', 'tutorial-images')
  AND (auth.jwt() ->> 'email') = 'tiknegm@gmail.com'
);

CREATE POLICY "NEGM Store Owner Delete Only"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id IN ('app-icons', 'app-screenshots', 'game-covers', 'banners', 'tutorial-images')
  AND (auth.jwt() ->> 'email') = 'tiknegm@gmail.com'
);
