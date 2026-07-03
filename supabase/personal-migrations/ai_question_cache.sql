-- Run this ONCE in the PERSONAL Supabase SQL editor
-- (project: mnsehcbusmbhpxvpwoqd) — this table lives in the personal
-- instance because Lovable Cloud stores only MCQ source/admin data.

CREATE TABLE IF NOT EXISTS public.ai_question_cache (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id    TEXT NOT NULL,
  segment       TEXT NOT NULL CHECK (segment IN ('academic','admission')),
  questions_data JSONB NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ai_question_cache_chapter_segment_key UNIQUE (chapter_id, segment)
);

GRANT SELECT ON public.ai_question_cache TO anon, authenticated;
GRANT ALL    ON public.ai_question_cache TO service_role;

ALTER TABLE public.ai_question_cache ENABLE ROW LEVEL SECURITY;

-- Cache is shared read-only content; every signed-in student may read.
DROP POLICY IF EXISTS "cache readable by all" ON public.ai_question_cache;
CREATE POLICY "cache readable by all"
  ON public.ai_question_cache FOR SELECT
  USING (true);

-- Writes only from server (service role bypasses RLS anyway).
