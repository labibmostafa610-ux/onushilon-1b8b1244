ALTER TABLE public.user_progress DROP CONSTRAINT IF EXISTS user_progress_chapter_id_fkey;

ALTER TABLE public.user_progress
  ALTER COLUMN chapter_id TYPE text USING chapter_id::text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_progress_user_id_chapter_id_key'
  ) THEN
    ALTER TABLE public.user_progress
      ADD CONSTRAINT user_progress_user_id_chapter_id_key UNIQUE (user_id, chapter_id);
  END IF;
END $$;