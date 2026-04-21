
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT, full_name TEXT, institution TEXT, standard TEXT, study_group TEXT, phone_number TEXT,
  name TEXT, phone TEXT, college TEXT, klass TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_key TEXT NOT NULL, subject_name TEXT NOT NULL, paper_name TEXT,
  chapter_names TEXT[] NOT NULL DEFAULT '{}',
  score INTEGER NOT NULL, total_questions INTEGER NOT NULL,
  time_taken_sec INTEGER NOT NULL, auto_submitted BOOLEAN NOT NULL DEFAULT false,
  exam_metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_exam_results_user ON public.exam_results(user_id, created_at DESC);
CREATE INDEX idx_exam_results_key ON public.exam_results(exam_key, score DESC, time_taken_sec ASC);
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own results" ON public.exam_results FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own results" ON public.exam_results FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_exam_rank(_exam_key TEXT, _score INTEGER, _time_taken_sec INTEGER)
RETURNS TABLE(rank BIGINT, total BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH peers AS (SELECT score, time_taken_sec FROM public.exam_results WHERE exam_key = _exam_key)
  SELECT (SELECT COUNT(*) + 1 FROM peers WHERE score > _score OR (score = _score AND time_taken_sec < _time_taken_sec))::BIGINT AS rank,
    (SELECT COUNT(*) FROM peers)::BIGINT AS total;
$$;

CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles" ON public.user_roles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.mcq_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id TEXT NOT NULL, paper_id TEXT NOT NULL, chapter_id TEXT NOT NULL,
  question TEXT NOT NULL,
  option_a TEXT NOT NULL, option_b TEXT NOT NULL, option_c TEXT NOT NULL, option_d TEXT NOT NULL,
  correct_index SMALLINT NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  source_pdf TEXT, source_page INTEGER,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_mcq_chapter_status ON public.mcq_questions(chapter_id, status);
CREATE INDEX idx_mcq_subject_paper ON public.mcq_questions(subject_id, paper_id);
ALTER TABLE public.mcq_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read approved mcqs" ON public.mcq_questions FOR SELECT TO authenticated USING (status = 'approved');
CREATE POLICY "Admins can read all mcqs" ON public.mcq_questions FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert mcqs" ON public.mcq_questions FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update mcqs" ON public.mcq_questions FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete mcqs" ON public.mcq_questions FOR DELETE USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER update_mcq_questions_updated_at BEFORE UPDATE ON public.mcq_questions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.get_random_mcqs(_chapter_ids TEXT[], _count INTEGER)
RETURNS SETOF public.mcq_questions
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.mcq_questions WHERE chapter_id = ANY(_chapter_ids) AND status = 'approved' ORDER BY random() LIMIT _count;
$$;

CREATE OR REPLACE FUNCTION public.get_mcq_chapter_stats()
RETURNS TABLE(chapter_id TEXT, subject_id TEXT, paper_id TEXT, approved_count BIGINT, pending_count BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT chapter_id, MIN(subject_id) AS subject_id, MIN(paper_id) AS paper_id,
    COUNT(*) FILTER (WHERE status = 'approved') AS approved_count,
    COUNT(*) FILTER (WHERE status = 'pending') AS pending_count
  FROM public.mcq_questions GROUP BY chapter_id;
$$;

INSERT INTO storage.buckets (id, name, public) VALUES ('mcq-sources', 'mcq-sources', false);
CREATE POLICY "Admins can read mcq sources" ON storage.objects FOR SELECT USING (bucket_id = 'mcq-sources' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can upload mcq sources" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'mcq-sources' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete mcq sources" ON storage.objects FOR DELETE USING (bucket_id = 'mcq-sources' AND public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.handle_first_admin()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS on_auth_user_created_first_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_first_admin AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_first_admin();

CREATE TABLE public.mcq_extraction_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  storage_path TEXT NOT NULL,
  subject_id TEXT NOT NULL, paper_id TEXT NOT NULL, chapter_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  inserted_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT, created_by UUID,
  started_at TIMESTAMPTZ, finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.mcq_extraction_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view all jobs" ON public.mcq_extraction_jobs FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can view own jobs" ON public.mcq_extraction_jobs FOR SELECT USING (auth.uid() = created_by);
CREATE POLICY "Admins can insert jobs" ON public.mcq_extraction_jobs FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update jobs" ON public.mcq_extraction_jobs FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER set_updated_at_mcq_extraction_jobs BEFORE UPDATE ON public.mcq_extraction_jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_mcq_extraction_jobs_status ON public.mcq_extraction_jobs(status);
CREATE INDEX idx_mcq_extraction_jobs_created_by ON public.mcq_extraction_jobs(created_by);
