-- Add image_url to MCQ questions for AI-generated figures
ALTER TABLE public.mcq_questions
ADD COLUMN IF NOT EXISTS image_url text;

-- Public storage bucket for MCQ figure images so students can view them
INSERT INTO storage.buckets (id, name, public)
VALUES ('mcq-images', 'mcq-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow public read access to mcq-images
DROP POLICY IF EXISTS "Public read mcq-images" ON storage.objects;
CREATE POLICY "Public read mcq-images"
ON storage.objects FOR SELECT
USING (bucket_id = 'mcq-images');

-- Allow service role / authenticated users to upload (writes happen via service role anyway)
DROP POLICY IF EXISTS "Authenticated upload mcq-images" ON storage.objects;
CREATE POLICY "Authenticated upload mcq-images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'mcq-images');