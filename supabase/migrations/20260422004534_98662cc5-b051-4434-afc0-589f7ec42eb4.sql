-- Routines table: stores user's daily study schedule
CREATE TABLE public.routines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own routines" ON public.routines
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own routines" ON public.routines
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own routines" ON public.routines
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own routines" ON public.routines
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_routines_updated_at
  BEFORE UPDATE ON public.routines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_routines_user_day ON public.routines(user_id, day_of_week);

-- Chapters table: master list of chapters per subject (admin-managed, public read)
CREATE TABLE public.chapters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id TEXT NOT NULL,
  chapter_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view chapters" ON public.chapters
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert chapters" ON public.chapters
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update chapters" ON public.chapters
  FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete chapters" ON public.chapters
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_chapters_subject ON public.chapters(subject_id);

-- User progress: tracks which chapters a user has completed
CREATE TABLE public.user_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, chapter_id)
);

ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own progress" ON public.user_progress
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own progress" ON public.user_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own progress" ON public.user_progress
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own progress" ON public.user_progress
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_user_progress_updated_at
  BEFORE UPDATE ON public.user_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_user_progress_user ON public.user_progress(user_id);

-- Syllabus progress aggregation function
CREATE OR REPLACE FUNCTION public.get_syllabus_progress(_user_id UUID)
RETURNS TABLE(subject_id TEXT, total_chapters BIGINT, completed_chapters BIGINT, pct INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT 
    c.subject_id,
    COUNT(c.id)::BIGINT AS total_chapters,
    COUNT(up.id) FILTER (WHERE up.is_completed = true)::BIGINT AS completed_chapters,
    CASE WHEN COUNT(c.id) = 0 THEN 0
         ELSE ((COUNT(up.id) FILTER (WHERE up.is_completed = true) * 100) / COUNT(c.id))::INTEGER
    END AS pct
  FROM public.chapters c
  LEFT JOIN public.user_progress up
    ON up.chapter_id = c.id AND up.user_id = _user_id
  GROUP BY c.subject_id;
$$;

-- Leaderboard function: sum of exam scores per user, joined with profile name
CREATE OR REPLACE FUNCTION public.get_leaderboard(_limit INTEGER DEFAULT 3)
RETURNS TABLE(user_id UUID, name TEXT, total_points BIGINT, rank BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH totals AS (
    SELECT er.user_id, COALESCE(SUM(er.score), 0)::BIGINT AS total_points
    FROM public.exam_results er
    GROUP BY er.user_id
  ),
  ranked AS (
    SELECT t.user_id, t.total_points,
      RANK() OVER (ORDER BY t.total_points DESC)::BIGINT AS rank
    FROM totals t
  )
  SELECT r.user_id,
    COALESCE(p.full_name, p.name, 'শিক্ষার্থী') AS name,
    r.total_points,
    r.rank
  FROM ranked r
  LEFT JOIN public.profiles p ON p.id = r.user_id
  ORDER BY r.rank ASC
  LIMIT _limit;
$$;

-- Get a specific user's leaderboard rank
CREATE OR REPLACE FUNCTION public.get_user_rank(_user_id UUID)
RETURNS TABLE(total_points BIGINT, rank BIGINT, total_users BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH totals AS (
    SELECT er.user_id, COALESCE(SUM(er.score), 0)::BIGINT AS total_points
    FROM public.exam_results er
    GROUP BY er.user_id
  ),
  ranked AS (
    SELECT t.user_id, t.total_points,
      RANK() OVER (ORDER BY t.total_points DESC)::BIGINT AS rank
    FROM totals t
  )
  SELECT
    COALESCE((SELECT total_points FROM ranked WHERE user_id = _user_id), 0)::BIGINT AS total_points,
    COALESCE((SELECT rank FROM ranked WHERE user_id = _user_id), 0)::BIGINT AS rank,
    (SELECT COUNT(*) FROM totals)::BIGINT AS total_users;
$$;

-- Enable realtime on all three tables
ALTER TABLE public.routines REPLICA IDENTITY FULL;
ALTER TABLE public.user_progress REPLICA IDENTITY FULL;
ALTER TABLE public.exam_results REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.routines;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_progress;
ALTER PUBLICATION supabase_realtime ADD TABLE public.exam_results;