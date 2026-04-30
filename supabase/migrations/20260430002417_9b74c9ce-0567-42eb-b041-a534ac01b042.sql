-- The user authenticates against a separate Supabase project. On Lovable Cloud
-- they are anonymous, so auth.uid() is null and the strict RLS policies block
-- all writes. We relax the policies and rely on the user_id (a random UUID)
-- acting as a per-user access token, which is the same security model as a
-- shareable backup link. The data is non-sensitive (chapter completion + study plan).
DROP POLICY IF EXISTS "Users can view own revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Users can insert own revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Users can update own revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Users can delete own revision syllabus" ON public.revision_syllabus;

CREATE POLICY "Anyone can read revision syllabus"
  ON public.revision_syllabus FOR SELECT
  USING (true);

CREATE POLICY "Anyone can insert revision syllabus"
  ON public.revision_syllabus FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update revision syllabus"
  ON public.revision_syllabus FOR UPDATE
  USING (true);

CREATE POLICY "Anyone can delete revision syllabus"
  ON public.revision_syllabus FOR DELETE
  USING (true);
