
CREATE TABLE public.notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id TEXT NOT NULL,
  paper_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  pdf_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.notes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

-- Anyone (including signed-out students) can read notes
CREATE POLICY "Notes are readable by everyone"
ON public.notes FOR SELECT
USING (true);

-- Only signed-in users can insert/update/delete (admin gate enforced in UI/server)
CREATE POLICY "Authenticated can insert notes"
ON public.notes FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated can update notes"
ON public.notes FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated can delete notes"
ON public.notes FOR DELETE TO authenticated
USING (true);

CREATE TRIGGER update_notes_updated_at
BEFORE UPDATE ON public.notes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX notes_chapter_idx ON public.notes(chapter_id);
CREATE INDEX notes_subject_paper_idx ON public.notes(subject_id, paper_id);

-- Storage policies for the notes-pdfs bucket (bucket itself is created via the storage tool)
CREATE POLICY "Notes PDFs are publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'notes-pdfs');

CREATE POLICY "Authenticated can upload notes PDFs"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'notes-pdfs');

CREATE POLICY "Authenticated can update notes PDFs"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'notes-pdfs');

CREATE POLICY "Authenticated can delete notes PDFs"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'notes-pdfs');
