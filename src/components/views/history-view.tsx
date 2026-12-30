"use client";

import { ChevronRight, Repeat2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { exerciseIdsInOrder, setsForExercise } from "@/lib/active-workout-store";
import { estimateOneRepMax } from "@/lib/calc";
import { formatDuration, formatLongDate, formatTime } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { fetchWorkoutSets, HISTORY_WEEKS, useExercises, useInvalidateAll, useRecentWorkouts, useWorkoutHistory, useWorkoutSets } from "@/lib/queries";
import { heatmapWeeks } from "@/lib/stats";
import { createClient } from "@/lib/supabase/client";
import type { Exercise, Workout, WorkoutSet } from "@/lib/types";
import { formatEstimate, formatVolume, formatWeight } from "@/lib/units";
import { Heatmap } from "../charts/heatmap";
import { useActiveWorkoutStore } from "../providers/active-workout";
import { useToast } from "../providers/toast";
import { useUnit } from "../providers/user";
import { Button } from "../ui/button";
import { Card, CardTitle, EmptyState, ErrorState, PageHeader, Skeleton } from "../ui/layout";
import { ConfirmSheet, Sheet } from "../ui/sheet";
import { TemplateEditor, type TemplateDraft } from "../workout/template-editor";

const PAGE_SIZE = 20;

export function HistoryView() {
  const unit = useUnit();
  const toast = useToast();
  const router = useRouter();
  const store = useActiveWorkoutStore();
  const invalidateAll = useInvalidateAll();
  const now = useNow(60_000);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const recent = useRecentWorkouts();
  const history = useWorkoutHistory(limit);
  const exercises = useExercises();
  const [viewing, setViewing] = useState<Workout | null>(null);
  const [deleting, setDeleting] = useState<Workout | null>(null);
  const [routine, setRoutine] = useState<TemplateDraft | null>(null);
  const [repeating, setRepeating] = useState<string | null>(null);

  const byId = new Map((exercises.data ?? []).map((e) => [e.id, e]));

  /** Clones the session: same exercises, weights and reps, nothing ticked. */
  async function repeat(workout: Workout) {
    setRepeating(workout.id);
    try {
      const sets = await fetchWorkoutSets(workout.id);
      const plan = exerciseIdsInOrder(sets).flatMap((id) => {
        const exercise = byId.get(id);
        return exercise ? [{ exercise, sets: setsForExercise(sets, id).map((s) => ({ weight: s.weight, reps: s.reps })) }] : [];
      });
      await store.start(workout.name, plan);
      router.push("/workout");
    } catch (cause) {
      toast.error(cause);
    } finally {
      setRepeating(null);
    }
  }

  return (
    <>
      <PageHeader title="History" />

      <Card className="mb-6">
        <CardTitle hint="Brighter days had more volume">Activity</CardTitle>
        {recent.data ? (
          <Heatmap weeks={heatmapWeeks(recent.data, new Date(now), HISTORY_WEEKS)} unit={unit} />
        ) : recent.error ? (
          <ErrorState error={recent.error} onRetry={() => recent.mutate()} />
        ) : (
          <Skeleton className="h-40" />
        )}
      </Card>

      <h2 className="mb-3 text-lg font-semibold">Workouts</h2>
      {history.error && !history.data ? (
        <Card>
          <ErrorState error={history.error} onRetry={() => history.mutate()} />
        </Card>
      ) : !history.data ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : history.data.workouts.length === 0 ? (
        <Card>
          <EmptyState title="No workouts yet">Finished workouts are listed here, newest first.</EmptyState>
        </Card>
      ) : (
        <>
          <ul className="grid gap-3 lg:grid-cols-2">
            {history.data.workouts.map((workout) => (
              <li key={workout.id} className="rounded-2xl border border-line bg-card">
                <button type="button" onClick={() => setViewing(workout)} className="flex w-full items-center gap-3 rounded-t-2xl p-4 text-left hover:bg-raised/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{workout.name}</span>
                    <span className="block text-sm text-muted">
                      {formatLongDate(workout.started_at)}, {formatTime(workout.started_at)}
                    </span>
                    <span className="mt-1.5 block text-sm text-zinc-300 tabular-nums">
                      {formatDuration(workout.duration_seconds ?? 0)} · {formatVolume(workout.total_volume, unit)}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                  <span className="sr-only">View details</span>
                </button>
                <div className="flex gap-2 border-t border-line p-2">
                  <Button size="sm" variant="ghost" className="flex-1" loading={repeating === workout.id} disabled={repeating !== null || !exercises.data} onClick={() => repeat(workout)}>
                    <Repeat2 className="size-4" aria-hidden /> Repeat workout
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(workout)} aria-label={`Delete ${workout.name}, ${formatLongDate(workout.started_at)}`}>
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {history.data.hasMore && (
            <Button className="mt-4 w-full" loading={history.isLoading} onClick={() => setLimit(limit + PAGE_SIZE)}>
              Show more
            </Button>
          )}
        </>
      )}

      {viewing && (
        <WorkoutDetail
          workout={viewing}
          exercises={byId}
          onClose={() => setViewing(null)}
          onSaveRoutine={(draft) => {
            setViewing(null);
            setRoutine(draft);
          }}
        />
      )}
      {routine && <TemplateEditor draft={routine} onClose={() => setRoutine(null)} />}
      {deleting && (
        <ConfirmSheet
          title="Delete this workout?"
          confirmLabel="Delete workout"
          danger
          onConfirm={async () => {
            const { error } = await createClient().from("workouts").delete().eq("id", deleting.id);
            if (error) throw error;
            await invalidateAll();
          }}
          onClose={() => setDeleting(null)}
        >
          {deleting.name} on {formatLongDate(deleting.started_at)} and all its sets will be removed from your history, charts and records. This can&apos;t be undone.
        </ConfirmSheet>
      )}
    </>
  );
}

type WorkoutDetailProps = {
  workout: Workout;
  exercises: Map<string, Exercise>;
  onClose: () => void;
  onSaveRoutine: (draft: TemplateDraft) => void;
};

function toRoutine(workout: Workout, sets: WorkoutSet[], exercises: Map<string, Exercise>): TemplateDraft {
  const items = exerciseIdsInOrder(sets).flatMap((id) => {
    const exercise = exercises.get(id);
    const logged = setsForExercise(sets, id);
    return exercise ? [{ exercise, sets: logged.length, reps: logged[0].reps }] : [];
  });
  return { id: null, name: workout.name, description: "", items };
}

function WorkoutDetail({ workout, exercises, onClose, onSaveRoutine }: WorkoutDetailProps) {
  const unit = useUnit();
  const { data: sets, error, mutate } = useWorkoutSets(workout.id);

  return (
    <Sheet
      title={workout.name}
      onClose={onClose}
      footer={
        <Button className="flex-1" disabled={!sets || exercises.size === 0} onClick={() => sets && onSaveRoutine(toRoutine(workout, sets, exercises))}>
          Save as routine
        </Button>
      }
    >
      <p className="text-sm text-muted">
        {formatLongDate(workout.started_at)}, {formatTime(workout.started_at)}
      </p>
      <p className="mt-1 text-sm text-zinc-300 tabular-nums">
        {formatDuration(workout.duration_seconds ?? 0)} · {formatVolume(workout.total_volume, unit)}
      </p>
      {workout.notes && <p className="mt-3 rounded-xl bg-bg p-3 text-sm whitespace-pre-wrap text-zinc-300">{workout.notes}</p>}

      {error && !sets ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : !sets ? (
        <Skeleton className="mt-4 h-48" />
      ) : (
        exerciseIdsInOrder(sets).map((id) => (
          <section key={id} className="mt-5">
            <h3 className="mb-1 font-semibold">{exercises.get(id)?.name ?? "Exercise"}</h3>
            <table className="w-full text-sm tabular-nums">
              <thead className="text-left text-muted">
                <tr>
                  <th scope="col" className="py-1 font-medium">Set</th>
                  <th scope="col" className="py-1 font-medium">Weight × reps</th>
                  <th scope="col" className="py-1 font-medium">RPE</th>
                  <th scope="col" className="py-1 text-right font-medium">Est. 1RM</th>
                </tr>
              </thead>
              <tbody>
                {setsForExercise(sets, id).map((set, i) => (
                  <tr key={set.id} className="border-t border-line">
                    <td className="py-2 text-muted">{i + 1}</td>
                    <td className="py-2">
                      {formatWeight(set.weight ?? 0, unit)} × {set.reps}
                    </td>
                    <td className="py-2 text-muted">{set.rpe ?? "–"}</td>
                    <td className="py-2 text-right text-muted">{set.weight ? formatEstimate(estimateOneRepMax(set.weight, set.reps ?? 0), unit) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}
    </Sheet>
  );
}
