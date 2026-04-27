-- Allow public (anon) read access to approved MCQs and chapters,
-- since user authentication will live on the personal Supabase project
-- and Lovable Cloud will only serve MCQ data.

-- mcq_questions: anyone can read approved MCQs (no auth required)
DROP POLICY IF EXISTS "Authenticated can read approved mcqs" ON public.mcq_questions;
DROP POLICY IF EXISTS "Public can read approved mcqs" ON public.mcq_questions;