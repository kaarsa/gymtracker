import { fetchAll } from "./queries";
import type { BrowserClient } from "./supabase/client";

async function loadEverything(supabase: BrowserClient) {
  const [workouts, sets, exercises, templates, templateExercises, bodyMetrics] = await Promise.all([
    fetchAll((a, b) => supabase.from("workouts").select().order("started_at").order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("workout_sets").select().order("workout_id").order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("exercises").select().order("name").order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("workout_templates").select().order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("template_exercises").select().order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("body_metrics").select().order("recorded_at").order("id").range(a, b)),
  ]);
  return { workouts, sets, exercises, templates, templateExercises, bodyMetrics };
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  if (typeof value !== "string") return String(value);
  // A leading apostrophe stops spreadsheets from running text such as "=HYPERLINK(...)" as a formula.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: string[], rows: (string | number | boolean | null)[][]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Everything, structured. Weights are in kg. */
export async function exportJson(supabase: BrowserClient) {
  const data = await loadEverything(supabase);
  const payload = { exported_at: new Date().toISOString(), weight_unit: "kg", ...data };
  download(`gym-tracker-${stamp()}.json`, JSON.stringify(payload, null, 2), "application/json");
}

/** One row per set. Weights are in kg. */
export async function exportCsv(supabase: BrowserClient) {
  const { workouts, sets, exercises } = await loadEverything(supabase);
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const setsByWorkout = new Map<string, typeof sets>();
  for (const set of sets) {
    const list = setsByWorkout.get(set.workout_id);
    if (list) list.push(set);
    else setsByWorkout.set(set.workout_id, [set]);
  }
  const rows = workouts.flatMap((w) =>
    (setsByWorkout.get(w.id) ?? [])
      .sort((a, b) => a.exercise_order - b.exercise_order || a.set_number - b.set_number)
      .map((s) => {
        const exercise = exerciseById.get(s.exercise_id);
        return [
          w.started_at,
          w.name,
          w.duration_seconds,
          exercise?.name ?? "",
          exercise?.muscle_group ?? "",
          exercise?.equipment ?? "",
          s.set_number,
          s.weight,
          s.reps,
          s.rpe,
          s.is_completed,
          w.notes,
        ];
      }),
  );
  const header = [
    "started_at", "workout", "duration_seconds", "exercise", "muscle_group", "equipment",
    "set_number", "weight_kg", "reps", "rpe", "completed", "workout_notes",
  ];
  download(`gym-tracker-${stamp()}.csv`, "\uFEFF" + toCsv(header, rows), "text/csv;charset=utf-8");
}
