import { useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
// Auth + user data (routines, user_progress, exam_results, profiles) -> personal Supabase
import { supabase } from "@/integrations/supabase/personal";
// MCQ data (chapters, mcq_questions) -> Lovable Cloud (public read)
import { supabaseLovable } from "@/integrations/supabase/lovable-cloud";
import { useAuth } from "@/lib/auth";

// ---------- Types ----------
export type Routine = {
  id: string;
  user_id: string;
  subject_name: string;
  topic_name: string;
  start_time: string;
  day_of_week: number;
};

export type SyllabusRow = {
  subject_id: string;
  total_chapters: number;
  completed_chapters: number;
  pct: number;
};

export type LeaderboardRow = {
  user_id: string;
  name: string;
  total_points: number;
  rank: number;
};

export type UserRank = {
  total_points: number;
  rank: number;
  total_users: number;
};

// ---------- Routines (today) ----------
export function useTodayRoutines() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = new Date().getDay();

  const query = useQuery({
    queryKey: ["routines", user?.id, today],
    enabled: !!user,
    queryFn: async (): Promise<Routine[]> => {
      const { data, error } = await supabase
        .from("routines")
        .select("*")
        .eq("user_id", user!.id)
        .eq("day_of_week", today)
        .order("start_time", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Realtime
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`routines-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "routines", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["routines", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  return query;
}

// ---------- Syllabus progress ----------
// Computes per-subject progress by joining chapters (Lovable Cloud) with
// user_progress (personal Supabase) on the client, since the data lives in
// two separate databases now.
export function useSyllabusProgress() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["syllabus-progress", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<SyllabusRow[]> => {
      const [chaptersRes, progressRes] = await Promise.all([
        supabaseLovable.from("chapters").select("id,subject_id"),
        supabase.from("user_progress").select("chapter_id,is_completed").eq("user_id", user!.id),
      ]);
      if (chaptersRes.error) throw chaptersRes.error;
      if (progressRes.error) throw progressRes.error;

      const doneSet = new Set<string>(
        (progressRes.data ?? [])
          .filter((p: { is_completed: boolean }) => p.is_completed)
          .map((p: { chapter_id: string }) => p.chapter_id)
      );

      const bySubject = new Map<string, { total: number; done: number }>();
      (chaptersRes.data ?? []).forEach((c: { id: string; subject_id: string }) => {
        const cur = bySubject.get(c.subject_id) ?? { total: 0, done: 0 };
        cur.total += 1;
        if (doneSet.has(c.id)) cur.done += 1;
        bySubject.set(c.subject_id, cur);
      });

      return Array.from(bySubject.entries()).map(([subject_id, v]) => ({
        subject_id,
        total_chapters: v.total,
        completed_chapters: v.done,
        pct: v.total === 0 ? 0 : Math.round((v.done * 100) / v.total),
      }));
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`progress-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_progress", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["syllabus-progress", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  return query;
}

export function useToggleChapterDone() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { chapterId: string; isCompleted: boolean }) => {
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("user_progress").upsert(
        {
          user_id: user.id,
          chapter_id: vars.chapterId,
          is_completed: vars.isCompleted,
          completed_at: vars.isCompleted ? new Date().toISOString() : null,
        },
        { onConflict: "user_id,chapter_id" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabus-progress", user?.id] });
    },
  });
}

// ---------- Leaderboard ----------
export function useLeaderboard(limit = 3) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const top = useQuery({
    queryKey: ["leaderboard-top", limit],
    queryFn: async (): Promise<LeaderboardRow[]> => {
      const { data, error } = await supabase.rpc("get_leaderboard", { _limit: limit });
      if (error) throw error;
      return (data ?? []) as LeaderboardRow[];
    },
  });

  const me = useQuery({
    queryKey: ["leaderboard-me", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<UserRank | null> => {
      const { data, error } = await supabase.rpc("get_user_rank", { _user_id: user!.id });
      if (error) throw error;
      return ((data ?? [])[0] ?? null) as UserRank | null;
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`leaderboard-realtime`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "exam_results" },
        () => {
          qc.invalidateQueries({ queryKey: ["leaderboard-top"] });
          qc.invalidateQueries({ queryKey: ["leaderboard-me"] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  return { top, me };
}

// ---------- Bulk insert routine template ----------
export function useApplyRoutineTemplate() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      items: Array<{ subject_name: string; topic_name: string; start_time: string; day_of_week: number }>
    ) => {
      if (!user) throw new Error("Not authenticated");
      const rows = items.map((i) => ({ ...i, user_id: user.id }));
      const { error } = await supabase.from("routines").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["routines", user?.id] });
    },
  });
}

// ---------- Delete a routine entry ----------
export function useDeleteRoutine() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("routines").delete().eq("id", id).eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["routines", user?.id] });
    },
  });
}

// ---------- All routines (any day), grouped by day in the page ----------
export function useAllRoutines() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["routines-all", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Routine[]> => {
      const { data, error } = await supabase
        .from("routines")
        .select("*")
        .eq("user_id", user!.id)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`routines-all-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "routines", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["routines-all", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  return query;
}

// ---------- Chapters with completion state for syllabus page ----------
export type ChapterRow = {
  id: string;
  subject_id: string;
  chapter_name: string;
  sort_order: number;
  is_completed: boolean;
};

export function useChaptersWithProgress() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["chapters-progress", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<ChapterRow[]> => {
      const [chaptersRes, progressRes] = await Promise.all([
        supabaseLovable.from("chapters").select("id,subject_id,chapter_name,sort_order").order("subject_id").order("sort_order"),
        supabase.from("user_progress").select("chapter_id,is_completed").eq("user_id", user!.id),
      ]);
      if (chaptersRes.error) throw chaptersRes.error;
      if (progressRes.error) throw progressRes.error;
      const doneMap = new Map<string, boolean>();
      (progressRes.data ?? []).forEach((p: { chapter_id: string; is_completed: boolean }) => {
        doneMap.set(p.chapter_id, p.is_completed);
      });
      return (chaptersRes.data ?? []).map((c: { id: string; subject_id: string; chapter_name: string; sort_order: number }) => ({
        ...c,
        is_completed: doneMap.get(c.id) ?? false,
      }));
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`chapters-progress-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_progress", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["chapters-progress", user.id] });
          qc.invalidateQueries({ queryKey: ["syllabus-progress", user.id] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  return query;
}

// ---------- Approved MCQ counts per canonical chapter_id ----------
// Used by the Syllabus page to show "0 questions / Coming Soon" badges.
export function useApprovedMcqCounts() {
  return useQuery({
    queryKey: ["approved-mcq-counts"],
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabaseLovable.rpc("get_mcq_chapter_stats");
      if (error) throw error;
      const m = new Map<string, number>();
      (data ?? []).forEach((row: { chapter_id: string; approved_count: number | string }) => {
        m.set(String(row.chapter_id), Number(row.approved_count) || 0);
      });
      return m;
    },
    staleTime: 60_000,
  });
}

// ---------- User progress keyed by canonical chapter_id string ----------
export function useUserProgressSet() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["user-progress-set", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase
        .from("user_progress")
        .select("chapter_id,is_completed")
        .eq("user_id", user!.id);
      if (error) throw error;
      const set = new Set<string>();
      (data ?? []).forEach((p: { chapter_id: string; is_completed: boolean }) => {
        if (p.is_completed) set.add(String(p.chapter_id));
      });
      return set;
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`user-progress-set-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_progress", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["user-progress-set", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  return query;
}

// Toggle a canonical (string) chapter_id as done/undone for the current user.
export function useToggleCanonicalChapterDone() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { chapterId: string; isCompleted: boolean }) => {
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("user_progress").upsert(
        {
          user_id: user.id,
          chapter_id: vars.chapterId,
          is_completed: vars.isCompleted,
          completed_at: vars.isCompleted ? new Date().toISOString() : null,
        },
        { onConflict: "user_id,chapter_id" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["user-progress-set", user?.id] });
    },
  });
}

// ---------- Predefined routine templates ----------
export const ROUTINE_TEMPLATES: Record<
  "admission" | "hsc",
  { label: string; items: Array<{ subject_name: string; topic_name: string; start_time: string; day_of_week: number }> }
> = {
  admission: {
    label: "Admission Prep",
    items: [
      // Sun..Thu: focused subject blocks
      { day_of_week: 0, start_time: "07:00", subject_name: "পদার্থবিজ্ঞান", topic_name: "ভেক্টর / গতিবিদ্যা" },
      { day_of_week: 0, start_time: "10:00", subject_name: "রসায়ন", topic_name: "গুণগত রসায়ন" },
      { day_of_week: 0, start_time: "16:00", subject_name: "গণিত", topic_name: "সরলরেখা ও বৃত্ত" },
      { day_of_week: 1, start_time: "07:00", subject_name: "জীববিজ্ঞান", topic_name: "কোষ বিভাজন" },
      { day_of_week: 1, start_time: "10:00", subject_name: "পদার্থবিজ্ঞান", topic_name: "নিউটনীয় বলবিদ্যা" },
      { day_of_week: 1, start_time: "16:00", subject_name: "ইংরেজি", topic_name: "Vocabulary" },
      { day_of_week: 2, start_time: "07:00", subject_name: "রসায়ন", topic_name: "রাসায়নিক বন্ধন" },
      { day_of_week: 2, start_time: "16:00", subject_name: "উচ্চতর গণিত", topic_name: "অন্তরীকরণ" },
      { day_of_week: 3, start_time: "07:00", subject_name: "পদার্থবিজ্ঞান", topic_name: "কাজ, শক্তি ও ক্ষমতা" },
      { day_of_week: 3, start_time: "16:00", subject_name: "জীববিজ্ঞান", topic_name: "মানব শারীরতত্ত্ব" },
      { day_of_week: 4, start_time: "07:00", subject_name: "গণিত", topic_name: "বিন্যাস ও সমাবেশ" },
      { day_of_week: 4, start_time: "16:00", subject_name: "রসায়ন", topic_name: "পরিমাণগত রসায়ন" },
      { day_of_week: 5, start_time: "09:00", subject_name: "মডেল টেস্ট", topic_name: "Full Mock Exam" },
      { day_of_week: 6, start_time: "10:00", subject_name: "রিভিশন", topic_name: "সপ্তাহের সব বিষয়" },
    ],
  },
  hsc: {
    label: "HSC Routine",
    items: [
      { day_of_week: 0, start_time: "08:00", subject_name: "বাংলা", topic_name: "গদ্য / পদ্য" },
      { day_of_week: 0, start_time: "11:00", subject_name: "পদার্থবিজ্ঞান", topic_name: "অধ্যায় অনুশীলন" },
      { day_of_week: 1, start_time: "08:00", subject_name: "ইংরেজি", topic_name: "Reading + Writing" },
      { day_of_week: 1, start_time: "11:00", subject_name: "রসায়ন", topic_name: "অধ্যায় অনুশীলন" },
      { day_of_week: 2, start_time: "08:00", subject_name: "গণিত", topic_name: "অনুশীলনী সমাধান" },
      { day_of_week: 2, start_time: "11:00", subject_name: "ICT", topic_name: "সংখ্যা পদ্ধতি" },
      { day_of_week: 3, start_time: "08:00", subject_name: "জীববিজ্ঞান", topic_name: "অধ্যায় অনুশীলন" },
      { day_of_week: 3, start_time: "11:00", subject_name: "উচ্চতর গণিত", topic_name: "জটিল সংখ্যা" },
      { day_of_week: 4, start_time: "08:00", subject_name: "পদার্থবিজ্ঞান", topic_name: "MCQ অনুশীলন" },
      { day_of_week: 4, start_time: "11:00", subject_name: "রসায়ন", topic_name: "MCQ অনুশীলন" },
      { day_of_week: 5, start_time: "10:00", subject_name: "সাপ্তাহিক টেস্ট", topic_name: "নির্বাচিত অধ্যায়" },
      { day_of_week: 6, start_time: "10:00", subject_name: "রিভিশন", topic_name: "দুর্বল অধ্যায় পুনরালোচনা" },
    ],
  },
};
