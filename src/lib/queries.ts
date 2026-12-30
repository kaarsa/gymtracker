"use client";

import useSWR, { useSWRConfig } from "swr";
import { createClient } from "./supabase/client";
import { addDays, startOfWeek } from "./dates";
import { newId } from "./id";
import type { Equipment, Exercise, MuscleGroup, PreviousSet } from "./types";

const PAGE = 1000; // Supabase returns at most 1000 rows per request by default.

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Reads every row of a query, page by page. The query must have a stable order. */
export async function fetchAll<T>(page: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Refetches everything on screen after a change that affects several views. */
export function useInvalidateAll() {
  const { mutate } = useSWRConfig();
  return () => mutate(() => true);
}

export function useExercises() {
  return useSWR("exercises", () =>
    fetchAll((from, to) => createClient().from("exercises").select().order("name").order("id").range(from, to)),
  );
}

export async function createExercise(userId: string, input: { name: string; muscle_group: MuscleGroup; equipment: Equipment }) {
  const { data, error } = await createClient()
    .from("exercises")
    .insert({ id: newId(), user_id: userId, is_custom: true, ...input })
    .select()
    .single();
  if (error?.code === "23505") throw new Error("You already have an exercise with that name.");
  if (error) throw error;
  return data as Exercise;
}

export function useTemplates() {
  return useSWR("templates", async () => {
    const { data, error } = await createClient()
      .from("workout_templates")
      .select("*, template_exercises(*)")
      .order("created_at")
      .order("name");
    if (error) throw error;
    return data.map((t) => ({
      ...t,
      template_exercises: [...t.template_exercises].sort((a, b) => a.position - b.position),
    }));
  });
}

export const HISTORY_WEEKS = 26;

/** Finished workouts from the last 26 weeks, for the dashboard and heatmap. */
export function useRecentWorkouts() {
  return useSWR("recent-workouts", () => {
    const since = addDays(startOfWeek(new Date()), -7 * (HISTORY_WEEKS - 1)).toISOString();
    return fetchAll((from, to) =>
      createClient()
        .from("workouts")
        .select("id, name, started_at, duration_seconds, total_volume")
        .not("ended_at", "is", null)
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .order("id")
        .range(from, to),
    );
  });
}

export function useLifetimeVolume() {
  return useSWR("lifetime-volume", async () => {
    const { data, error } = await createClient().rpc("lifetime_volume");
    if (error) throw error;
    return data;
  });
}

export function useRecentExerciseSessions(days: number) {
  return useSWR(["recent-sessions", days], () =>
    fetchAll((from, to) =>
      createClient()
        .from("exercise_sessions")
        .select()
        .gte("started_at", addDays(new Date(), -days).toISOString())
        .order("started_at")
        .order("exercise_id")
        .range(from, to),
    ),
  );
}

export function useExerciseHistory(exerciseId: string | null) {
  return useSWR(
    exerciseId ? ["exercise-history", exerciseId] : null,
    () =>
      fetchAll((from, to) =>
        createClient()
          .from("exercise_sessions")
          .select()
          .eq("exercise_id", exerciseId!)
          .order("started_at")
          .order("workout_id")
          .range(from, to),
      ),
    { keepPreviousData: true },
  );
}

/** The newest `limit` finished workouts, plus whether there are more. */
export function useWorkoutHistory(limit: number) {
  return useSWR(
    ["history", limit],
    async () => {
      const { data, error } = await createClient()
        .from("workouts")
        .select()
        .not("ended_at", "is", null)
        .order("started_at", { ascending: false })
        .order("id")
        .range(0, limit);
      if (error) throw error;
      return { workouts: data.slice(0, limit), hasMore: data.length > limit };
    },
    { keepPreviousData: true },
  );
}

export async function fetchWorkoutSets(workoutId: string) {
  const { data, error } = await createClient()
    .from("workout_sets")
    .select()
    .eq("workout_id", workoutId)
    .eq("is_completed", true)
    .order("exercise_order")
    .order("set_number");
  if (error) throw error;
  return data;
}

export function useWorkoutSets(workoutId: string) {
  return useSWR(["workout-sets", workoutId], () => fetchWorkoutSets(workoutId));
}

export function usePersonalRecords() {
  return useSWR("personal-records", async () => {
    const { data, error } = await createClient().rpc("personal_records");
    if (error) throw error;
    return data;
  });
}

/** The caller's last logged sets for each exercise, keyed by exercise id. */
export function usePreviousSets(exerciseIds: string[]) {
  const ids = [...exerciseIds].sort();
  return useSWR(
    ids.length ? ["previous-sets", ...ids] : null,
    async () => {
      const { data, error } = await createClient().rpc("last_session_sets", { p_exercise_ids: ids });
      if (error) throw error;
      const byExercise = new Map<string, PreviousSet[]>();
      for (const set of data) byExercise.set(set.exercise_id, [...(byExercise.get(set.exercise_id) ?? []), set]);
      return byExercise;
    },
    { keepPreviousData: true },
  );
}

export function useBodyMetrics() {
  return useSWR("body-metrics", () =>
    fetchAll((from, to) =>
      createClient().from("body_metrics").select().order("recorded_at", { ascending: false }).order("id").range(from, to),
    ),
  );
}
