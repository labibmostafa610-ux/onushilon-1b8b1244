-- Revision Syllabus backup table
-- Stores per-user syllabus with chapters and generated routine plan as JSONB.
-- LocalStorage is the primary store; this table is an auto-synced backup.
CREATE TABLE public.revision_syllabus (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  client_id TEXT NOT NULL, -- the localStorage uuid (for upsert-by-client-id)
  name TEXT NOT NULL,
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{subjectId, chapterId, name, completed, completedAt}]
  routine JSONB NOT NULL DEFAULT '{}'::jsonb,  -- {dayHours, nightHours, mode, dailyPlan: [{date, tasks:[...]}]}
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);

ALTER TABLE public.revision_syllabus ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own revision syllabus"
  ON public.revision_syllabus FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own revision syllabus"
  ON public.revision_syllabus FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own revision syllabus"
  ON public.revision_syllabus FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own revision syllabus"
  ON public.revision_syllabus FOR DELETE
  USING (auth.uid() = user_id);

CREATE TRIGGER trg_revision_syllabus_updated
  BEFORE UPDATE ON public.revision_syllabus
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_revision_syllabus_user ON public.revision_syllabus(user_id);
