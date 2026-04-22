ALTER TABLE public.mcq_extraction_jobs
  ADD COLUMN IF NOT EXISTS progress_stage text NOT NULL DEFAULT 'queued',
  ADD COLUMN IF NOT EXISTS progress_pct integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS progress_message text,
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_heartbeat_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS timeout_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS cancel_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS file_size_bytes bigint,
  ADD COLUMN IF NOT EXISTS last_error_code text,
  ADD COLUMN IF NOT EXISTS recovery_note text;

CREATE INDEX IF NOT EXISTS idx_mcq_extraction_jobs_status_timeout
  ON public.mcq_extraction_jobs (status, progress_stage, timeout_at, created_at desc);

DROP TRIGGER IF EXISTS update_mcq_extraction_jobs_updated_at ON public.mcq_extraction_jobs;
CREATE TRIGGER update_mcq_extraction_jobs_updated_at
BEFORE UPDATE ON public.mcq_extraction_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();