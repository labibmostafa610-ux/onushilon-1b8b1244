import { useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
export function useSyllabusProgress() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["syllabus-progress", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<SyllabusRow[]> => {
      const { data, error } = await supabase.rpc("get_syllabus_progress", {
        _user_id: user!.id,
      });
      if (error) throw error;
      return (data ?? []) as SyllabusRow[];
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
