ALTER TABLE public.mcq_questions
  ADD COLUMN IF NOT EXISTS extraction_job_id uuid,
  ADD COLUMN IF NOT EXISTS source_chunk integer;

CREATE INDEX IF NOT EXISTS idx_mcq_questions_extraction_job_chunk
  ON public.mcq_questions (extraction_job_id, source_chunk, created_by);