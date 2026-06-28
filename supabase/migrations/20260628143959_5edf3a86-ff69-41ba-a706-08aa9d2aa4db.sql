
-- Restrict notes table writes to admins only
DROP POLICY IF EXISTS "Anyone can insert notes" ON public.notes;
DROP POLICY IF EXISTS "Anyone can update notes" ON public.notes;
DROP POLICY IF EXISTS "Anyone can delete notes" ON public.notes;

CREATE POLICY "Admins can insert notes" ON public.notes
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update notes" ON public.notes
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete notes" ON public.notes
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Restrict notes-pdfs storage bucket writes to admins only
DROP POLICY IF EXISTS "Anyone can upload notes PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update notes PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete notes PDFs" ON storage.objects;

CREATE POLICY "Admins can upload notes PDFs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'notes-pdfs' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update notes PDFs" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'notes-pdfs' AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (bucket_id = 'notes-pdfs' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete notes PDFs" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'notes-pdfs' AND public.has_role(auth.uid(), 'admin'));
