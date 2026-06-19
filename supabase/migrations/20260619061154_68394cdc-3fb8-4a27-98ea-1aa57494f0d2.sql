
DROP POLICY IF EXISTS "Authenticated can insert notes" ON public.notes;
DROP POLICY IF EXISTS "Authenticated can update notes" ON public.notes;
DROP POLICY IF EXISTS "Authenticated can delete notes" ON public.notes;

CREATE POLICY "Anyone can insert notes" ON public.notes FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone can update notes" ON public.notes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete notes" ON public.notes FOR DELETE TO anon, authenticated USING (true);

GRANT INSERT, UPDATE, DELETE ON public.notes TO anon;

DROP POLICY IF EXISTS "Authenticated can upload notes PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can update notes PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can delete notes PDFs" ON storage.objects;

CREATE POLICY "Anyone can upload notes PDFs" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'notes-pdfs');
CREATE POLICY "Anyone can update notes PDFs" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'notes-pdfs');
CREATE POLICY "Anyone can delete notes PDFs" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'notes-pdfs');
