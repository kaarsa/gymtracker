"use client";

import { Copy, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useSWRConfig } from "swr";
import type { PlannedExercise } from "@/lib/active-workout-store";
import { useExercises, useTemplates } from "@/lib/queries";
import { createClient } from "@/lib/supabase/client";
import type { Exercise, TemplateWithExercises } from "@/lib/types";
import { useActiveWorkout, useActiveWorkoutStore } from "../providers/active-workout";
import { useToast } from "../providers/toast";
import { Button } from "../ui/button";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from "../ui/layout";
import { ConfirmSheet } from "../ui/sheet";
import { ActiveWorkout } from "../workout/active-workout";
import { TemplateEditor, type TemplateDraft } from "../workout/template-editor";

export function WorkoutView() {
  const { ready, session, sync } = useActiveWorkout();
  if (session) return <ActiveWorkout key={session.workout.id} session={session} sync={sync} />;
  if (!ready) return <Skeleton className="h-64" />;
  return <StartWorkout />;
}

type ResolvedItem = { exercise: Exercise; sets: number; reps: number };

function resolveItems(template: TemplateWithExercises, exercises: Map<string, Exercise>): ResolvedItem[] {
  return template.template_exercises.flatMap((item) => {
    const exercise = exercises.get(item.exercise_id);
    return exercise ? [{ exercise, sets: item.target_sets, reps: item.target_reps }] : [];
  });
}

function StartWorkout() {
  const store = useActiveWorkoutStore();
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const templates = useTemplates();
  const exercises = useExercises();
  const [starting, setStarting] = useState<string | null>(null);
  const [editing, setEditing] = useState<TemplateDraft | null>(null);
  const [deleting, setDeleting] = useState<TemplateWithExercises | null>(null);

  async function start(key: string, name: string, plan: PlannedExercise[]) {
    setStarting(key);
    try {
      await store.start(name, plan);
    } catch (cause) {
      toast.error(cause);
    } finally {
      setStarting(null);
    }
  }

  const error = templates.error ?? exercises.error;
  const byId = exercises.data && new Map(exercises.data.map((e) => [e.id, e]));

  return (
    <>
      <PageHeader title="Start a workout" />
      <Button variant="primary" className="h-16 w-full text-lg" loading={starting === "empty"} disabled={starting !== null} onClick={() => start("empty", "Workout", [])}>
        <Play className="size-5" aria-hidden /> Start empty workout
      </Button>

      <div className="mt-8 mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Routines</h2>
        <Button size="sm" onClick={() => setEditing({ id: null, name: "", description: "", items: [] })}>
          <Plus className="size-4" aria-hidden /> New routine
        </Button>
      </div>

      {error && !(templates.data && byId) ? (
        <Card>
          <ErrorState
            error={error}
            onRetry={() => {
              void templates.mutate();
              void exercises.mutate();
            }}
          />
        </Card>
      ) : !templates.data || !byId ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : templates.data.length === 0 ? (
        <Card>
          <EmptyState title="No routines yet">Create one to start your next workout in a single tap.</EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {templates.data.map((template) => {
            const items = resolveItems(template, byId);
            const own = template.user_id !== null;
            const draft = { name: template.name, description: template.description ?? "", items };
            return (
              <li key={template.id} className="flex flex-col rounded-2xl border border-line bg-card p-4">
                <div className="flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg font-semibold">{template.name}</h3>
                    {template.description && <p className="text-sm text-muted">{template.description}</p>}
                  </div>
                  {own ? (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${template.name}`} onClick={() => setEditing({ id: template.id, ...draft })}>
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${template.name}`} onClick={() => setDeleting(template)}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Make my own copy of ${template.name}`}
                      onClick={() => setEditing({ id: null, ...draft, name: `My ${template.name}` })}
                    >
                      <Copy className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
                <p className="mt-3 mb-4 flex-1 text-sm text-zinc-300">{items.map((item) => item.exercise.name).join(", ")}</p>
                <Button
                  loading={starting === template.id}
                  disabled={starting !== null}
                  onClick={() =>
                    start(
                      template.id,
                      template.name,
                      items.map((item) => ({
                        exercise: item.exercise,
                        sets: Array.from({ length: item.sets }, () => ({ weight: null, reps: item.reps })),
                      })),
                    )
                  }
                >
                  Start {template.name}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {editing && <TemplateEditor draft={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmSheet
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete routine"
          danger
          onConfirm={async () => {
            const { error: failure } = await createClient().from("workout_templates").delete().eq("id", deleting.id);
            if (failure) throw failure;
            await mutate("templates");
          }}
          onClose={() => setDeleting(null)}
        >
          Workouts you&apos;ve already logged with it are kept.
        </ConfirmSheet>
      )}
    </>
  );
}
