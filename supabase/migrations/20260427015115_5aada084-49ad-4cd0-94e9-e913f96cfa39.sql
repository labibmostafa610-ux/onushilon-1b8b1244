-- Allow anonymous (public) read access to MCQ data so the app can fetch
-- without needing a Lovable Cloud auth session (auth lives on personal Supabase).

CREATE POLICY "Public can read approved mcqs" ON public.mcq_questions
  FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "Public can read chapters" ON public.chapters
  FOR SELECT TO anon, authenticated
  USING (true);