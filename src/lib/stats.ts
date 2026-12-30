import { addDays, dayKey, startOfDay, startOfWeek } from "./dates";
import { MUSCLE_GROUPS, type ExerciseSession, type MuscleGroup } from "./types";

export type WorkoutSummary = {
  id: string;
  name: string;
  started_at: string;
  duration_seconds: number | null;
  total_volume: number;
};

/** Consecutive training days ending today, or yesterday if today has no workout yet. */
export function currentStreak(workouts: WorkoutSummary[], now: Date): number {
  const days = new Set(workouts.map((w) => dayKey(new Date(w.started_at))));
  let cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function dashboardTotals(workouts: WorkoutSummary[], now: Date) {
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const week = startOfWeek(now).getTime();
  let workoutsThisMonth = 0;
  let volumeThisMonth = 0;
  let activeSecondsThisWeek = 0;
  for (const w of workouts) {
    const started = new Date(w.started_at).getTime();
    if (started >= month) {
      workoutsThisMonth += 1;
      volumeThisMonth += w.total_volume;
    }
    if (started >= week) activeSecondsThisWeek += w.duration_seconds ?? 0;
  }
  return { workoutsThisMonth, volumeThisMonth, activeSecondsThisWeek, streak: currentStreak(workouts, now) };
}

/** Tonnage per Monday-based week, oldest first, including empty weeks. */
export function weeklyVolume(workouts: WorkoutSummary[], now: Date, weeks: number) {
  const first = addDays(startOfWeek(now), -7 * (weeks - 1));
  const buckets = Array.from({ length: weeks }, (_, i) => ({ week: addDays(first, i * 7), volume: 0, workouts: 0 }));
  const byKey = new Map(buckets.map((b) => [dayKey(b.week), b]));
  for (const w of workouts) {
    const bucket = byKey.get(dayKey(startOfWeek(new Date(w.started_at))));
    if (bucket) {
      bucket.volume += w.total_volume;
      bucket.workouts += 1;
    }
  }
  return buckets;
}

export function setsPerMuscle(sessions: ExerciseSession[]): { muscle: MuscleGroup; sets: number }[] {
  return MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    sets: sessions.reduce((sum, s) => (s.muscle_group === muscle ? sum + s.set_count : sum), 0),
  }));
}

export type HeatmapDay = { date: Date; workouts: number; volume: number; level: 0 | 1 | 2 | 3 | 4 };

/** Columns of Monday-to-Sunday weeks ending with the current week. Future days are omitted. */
export function heatmapWeeks(workouts: WorkoutSummary[], now: Date, weeks: number): HeatmapDay[][] {
  const byDay = new Map<string, { workouts: number; volume: number }>();
  for (const w of workouts) {
    const key = dayKey(new Date(w.started_at));
    const day = byDay.get(key) ?? { workouts: 0, volume: 0 };
    byDay.set(key, { workouts: day.workouts + 1, volume: day.volume + w.total_volume });
  }
  const peak = Math.max(0, ...[...byDay.values()].map((d) => d.volume));
  const first = addDays(startOfWeek(now), -7 * (weeks - 1));
  const today = startOfDay(now).getTime();

  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d))
      .filter((date) => date.getTime() <= today)
      .map((date) => {
        const day = byDay.get(dayKey(date)) ?? { workouts: 0, volume: 0 };
        // Any workout shows at least level 1, so bodyweight-only days are never blank.
        const level = day.workouts === 0 ? 0 : peak === 0 ? 1 : Math.max(1, Math.ceil((day.volume / peak) * 4));
        return { date, ...day, level: level as HeatmapDay["level"] };
      }),
  );
}
