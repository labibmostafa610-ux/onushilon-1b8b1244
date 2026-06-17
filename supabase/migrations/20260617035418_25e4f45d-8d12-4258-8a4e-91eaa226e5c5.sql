
-- 1) revision_syllabus: remove permissive policies. Access is only via server functions using service_role.
DROP POLICY IF EXISTS "Anyone can read revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Anyone can insert revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Anyone can update revision syllabus" ON public.revision_syllabus;
DROP POLICY IF EXISTS "Anyone can delete revision syllabus" ON public.revision_syllabus;
REVOKE ALL ON public.revision_syllabus FROM anon, authenticated;
GRANT ALL ON public.revision_syllabus TO service_role;

-- 2) user_roles: prevent privilege escalation. Drop legacy ALL policy and add explicit restrictive policies.
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
CREATE POLICY "Admins can insert roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update roles" ON public.user_roles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
-- Existing SELECT policies remain ("Admins can view all roles", "Users can view own roles").

-- 3) mcq-images bucket: restrict uploads to admins only.
DROP POLICY IF EXISTS "Authenticated upload mcq-images" ON storage.objects;
CREATE POLICY "Admins can upload mcq-images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'mcq-images' AND public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update mcq-images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'mcq-images' AND public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete mcq-images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'mcq-images' AND public.has_role(auth.uid(), 'admin'::app_role));

-- 4) Lock down SECURITY DEFINER functions: revoke EXECUTE from anon; keep authenticated where used by the app.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_exam_rank(text, integer, integer) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_random_mcqs(text[], integer) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_mcq_chapter_stats() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_user_rank(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_syllabus_progress(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(integer) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_exam_rank(text, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_random_mcqs(text[], integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_mcq_chapter_stats() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_rank(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_syllabus_progress(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(integer) TO authenticated, service_role;
