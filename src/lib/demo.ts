import { addDays, startOfDay } from "./dates";
import { newId } from "./id";
import type { BrowserClient } from "./supabase/client";
import type { Database, Exercise } from "./types";

type Tables = Database["public"]["Tables"];

type DemoLift = { name: string; weight: number; step: number; reps: number[] };

/** Week-one working weights in kg. `step` is added each week: progressive overload. */
const SESSIONS: { name: string; daysAgo: number; minutes: number; lifts: DemoLift[] }[] = [
  {
    name: "Push",
    daysAgo: 6,
    minutes: 66,
    lifts: [
      { name: "Barbell Bench Press", weight: 72.5, step: 2.5, reps: [6, 6, 6, 5] },
      { name: "Overhead Press", weight: 42.5, step: 1.25, reps: [8, 8, 7] },
      { name: "Incline Dumbbell Press", weight: 24, step: 1, reps: [10, 10, 9] },
      { name: "Lateral Raise", weight: 9, step: 0.5, reps: [15, 14, 12] },
      { name: "Triceps Pushdown", weight: 25, step: 1.25, reps: [12, 12, 11] },
    ],
  },
  {
    name: "Pull",
    daysAgo: 4,
    minutes: 71,
    lifts: [
      { name: "Deadlift", weight: 120, step: 5, reps: [5, 5, 5] },
      { name: "Lat Pulldown", weight: 57.5, step: 2.5, reps: [10, 10, 9] },
      { name: "Barbell Row", weight: 60, step: 2.5, reps: [8, 8, 8] },
      { name: "Face Pull", weight: 20, step: 1.25, reps: [15, 15, 14] },
      { name: "Barbell Curl", weight: 30, step: 1.25, reps: [10, 9, 8] },
    ],
  },
  {
    name: "Legs",
    daysAgo: 2,
    minutes: 78,
    lifts: [
      { name: "Barbell Back Squat", weight: 95, step: 2.5, reps: [6, 6, 6, 5] },
      { name: "Romanian Deadlift", weight: 80, step: 2.5, reps: [8, 8, 8] },
      { name: "Leg Press", weight: 160, step: 10, reps: [12, 12, 10] },
      { name: "Lying Leg Curl", weight: 40, step: 2.5, reps: [12, 11, 10] },
      { name: "Standing Calf Raise", weight: 70, step: 5, reps: [15, 15, 13] },
      { name: "Hanging Leg Raise", weight: 0, step: 0, reps: [12, 11, 10] },
    ],
  },
  {
    name: "Full Body",
    daysAgo: 1,
    minutes: 58,
    lifts: [
      { name: "Barbell Bench Press", weight: 67.5, step: 2.5, reps: [8, 8, 8] },
      { name: "Barbell Back Squat", weight: 85, step: 2.5, reps: [8, 8, 7] },
      { name: "Seated Cable Row", weight: 55, step: 2.5, reps: [10, 10, 10] },
      { name: "Dumbbell Shoulder Press", weight: 20, step: 1, reps: [10, 9, 9] },
      { name: "Cable Crunch", weight: 35, step: 2.5, reps: [15, 15, 14] },
    ],
  },
];

const WEEKS = 4;

export async function seedDemoHistory(supabase: BrowserClient, userId: string, exercises: Exercise[]) {
  const existing = await supabase.from("workouts").select("id").eq("is_demo", true).limit(1);
  if (existing.error) throw existing.error;
  if (existing.data.length) throw new Error("Demo history is already loaded.");

  const idByName = new Map(exercises.filter((e) => e.user_id === null).map((e) => [e.name, e.id]));
  const today = startOfDay(new Date());
  const workouts: Tables["workouts"]["Insert"][] = [];
  const sets: Tables["workout_sets"]["Insert"][] = [];

  for (let week = 0; week < WEEKS; week++) {
    for (const session of SESSIONS) {
      const started = addDays(today, -(session.daysAgo + 7 * (WEEKS - 1 - week)));
      started.setHours(17, 10 + ((week * 13 + session.daysAgo * 7) % 40));
      const duration = (session.minutes + ((week * 5 + session.daysAgo) % 9) - 4) * 60;
      const workoutId = newId();
      let volume = 0;

      session.lifts.forEach((lift, order) => {
        const exerciseId = idByName.get(lift.name);
        if (!exerciseId) throw new Error(`Default exercise "${lift.name}" is missing. Run supabase/schema.sql again.`);
        const weight = lift.weight + lift.step * week;
        lift.reps.forEach((target, i) => {
          // The last set earns an extra rep in even weeks, so progress is not perfectly linear.
          const reps = i === lift.reps.length - 1 && week % 2 === 1 ? target + 1 : target;
          volume += weight * reps;
          sets.push({
            id: newId(),
            workout_id: workoutId,
            exercise_id: exerciseId,
            exercise_order: order,
            set_number: i + 1,
            weight,
            reps,
            rpe: Math.min(9.5, 7 + i * 0.5 + (week === WEEKS - 1 ? 0.5 : 0)),
            is_completed: true,
            created_at: new Date(started.getTime() + (order * 12 + i * 3) * 60_000).toISOString(),
          });
        });
      });

      workouts.push({
        id: workoutId,
        user_id: userId,
        name: session.name,
        started_at: started.toISOString(),
        ended_at: new Date(started.getTime() + duration * 1000).toISOString(),
        duration_seconds: duration,
        total_volume: volume,
        is_demo: true,
      });
    }
  }

  const metrics = Array.from({ length: WEEKS * 3 }, (_, i) => {
    const recorded = addDays(today, -Math.round(((WEEKS * 3 - 1 - i) * 7) / 3) - 1);
    recorded.setHours(7, 30);
    return {
      id: newId(),
      user_id: userId,
      recorded_at: recorded.toISOString(),
      weight: Math.round((82.4 - i * 0.14 + [0.2, -0.15, 0.05][i % 3]) * 10) / 10,
      body_fat_pct: Math.round((18.6 - i * 0.1 + [0.1, 0, -0.1][i % 3]) * 10) / 10,
      is_demo: true,
    };
  });

  const workoutInsert = await supabase.from("workouts").insert(workouts);
  if (workoutInsert.error) throw workoutInsert.error;
  const setInsert = await supabase.from("workout_sets").insert(sets);
  const metricInsert = setInsert.error ? null : await supabase.from("body_metrics").insert(metrics);
  const error = setInsert.error ?? metricInsert?.error;
  if (error) {
    await removeDemoHistory(supabase).catch(() => undefined); // never leave half a history behind
    throw error;
  }
}

export async function removeDemoHistory(supabase: BrowserClient) {
  const workouts = await supabase.from("workouts").delete().eq("is_demo", true);
  if (workouts.error) throw workouts.error;
  const metrics = await supabase.from("body_metrics").delete().eq("is_demo", true);
  if (metrics.error) throw metrics.error;
}
