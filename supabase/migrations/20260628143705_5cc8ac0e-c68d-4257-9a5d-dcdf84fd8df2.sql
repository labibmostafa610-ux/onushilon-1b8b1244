
CREATE TABLE IF NOT EXISTS public.mcq_questions_backup (
  backup_id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  backup_taken_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  id UUID NOT NULL,
  subject_id TEXT,
  paper_id TEXT,
  chapter_id TEXT,
  question TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_index INT,
  explanation TEXT,
  image_description TEXT,
  status TEXT,
  source_pdf TEXT,
  source_page INT,
  original_data JSONB NOT NULL,
  created_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_mcq_backup_taken_at ON public.mcq_questions_backup(backup_taken_at DESC);
CREATE INDEX IF NOT EXISTS idx_mcq_backup_orig_id ON public.mcq_questions_backup(id);
CREATE INDEX IF NOT EXISTS idx_mcq_backup_chapter ON public.mcq_questions_backup(chapter_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mcq_questions_backup TO authenticated;
GRANT ALL ON public.mcq_questions_backup TO service_role;

ALTER TABLE public.mcq_questions_backup ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view backups"
  ON public.mcq_questions_backup FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage backups"
  ON public.mcq_questions_backup FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Initial snapshot of every current MCQ
INSERT INTO public.mcq_questions_backup (
  id, subject_id, paper_id, chapter_id, question,
  option_a, option_b, option_c, option_d, correct_index,
  explanation, image_description, status, source_pdf, source_page,
  original_data, created_at
)
SELECT
  q.id, q.subject_id, q.paper_id, q.chapter_id, q.question,
  q.option_a, q.option_b, q.option_c, q.option_d, q.correct_index,
  q.explanation, q.image_description, q.status, q.source_pdf, q.source_page,
  to_jsonb(q.*), q.created_at
FROM public.mcq_questions q;
