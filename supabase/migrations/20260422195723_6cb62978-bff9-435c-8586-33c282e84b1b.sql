ALTER TABLE public.mcq_extraction_jobs
  ADD COLUMN IF NOT EXISTS total_pages integer,
  ADD COLUMN IF NOT EXISTS total_chunks integer,
  ADD COLUMN IF NOT EXISTS current_chunk integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS file_name text;

ALTER PUBLICATION supabase_realtime ADD TABLE public.mcq_extraction_jobs;