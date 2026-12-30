"use client";

import { ArrowDown, ArrowUp, Cloud, CloudOff, Ellipsis, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { exerciseIdsInOrder, setsForExercise, type ActiveSession, type SyncState } from "@/lib/active-workout-store";
import { unlockAudio } from "@/lib/alerts";
import { formatClock } from "@/lib/dates";
import { useLocalStore, useNow } from "@/lib/hooks";
import { useInvalidateAll, usePreviousSets } from "@/lib/queries";
import { REST_OPTIONS, restSeconds, startRest, stopRest } from "@/lib/rest-timer";
import type { PreviousSet, WorkoutSet } from "@/lib/types";
import { formatVolume } from "@/lib/units";
import { useActiveWorkoutStore } from "../providers/active-workout";
import { useToast } from "../providers/toast";
import { useUnit } from "../providers/user";
import { Button } from "../ui/button";
import { Field, Input, inputClass, NumberInput, Segmented } from "../ui/fields";
import { Card, EmptyState } from "../ui/layout";
import { ConfirmSheet, Sheet } from "../ui/sheet";
import { errorMessage } from "@/lib/errors";
import { ExercisePicker } from "./exercise-picker";
import { SET_GRID, SetRow } from "./set-row";

export function ActiveWorkout({ session, sync }: { session: ActiveSession; sync: SyncState }) {
  const store = useActiveWorkoutStore();
  const unit = useUnit();
  const rest = useLocalStore(restSeconds);
  const [sheet, setSheet] = useState<"picker" | "finish" | "discard" | null>(null);
  const exerciseIds = exerciseIdsInOrder(session.sets);
  const { data: previous } = usePreviousSets(exerciseIds);
  useWakeLock();

  const done = session.sets.filter((s) => s.is_completed);
  const volume = done.reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);

  return (
    <>
      <header className="sticky top-0 z-10 -mx-3 mb-4 border-b border-line bg-bg/95 px-3 pt-[env(safe-area-inset-top)] pb-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-3 pt-2">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold">{session.workout.name}</h1>
            <p className="flex items-center gap-2 text-sm text-muted tabular-nums">
              <Elapsed since={session.workout.started_at} />
              <SyncBadge sync={sync} />
            </p>
          </div>
          <Button variant="primary" onClick={() => setSheet("finish")}>
            Finish
          </Button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <strong className="text-zinc-100 tabular-nums">
            {done.length}/{session.sets.length}
          </strong>{" "}
          sets · <strong className="text-zinc-100 tabular-nums">{formatVolume(volume, unit)}</strong>
        </p>
        <div className="flex items-center gap-2 text-sm text-muted">
          Rest
          <Segmented label="Rest time" value={rest} onChange={restSeconds.set} options={REST_OPTIONS.map((s) => ({ value: s, label: `${s}s` }))} />
        </div>
      </div>

      {exerciseIds.length === 0 ? (
        <Card>
          <EmptyState title="Add your first exercise">Each one starts with three sets. Add or remove sets as you go.</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {exerciseIds.map((id, i) => (
            <ExerciseCard
              key={id}
              exerciseId={id}
              session={session}
              sets={setsForExercise(session.sets, id)}
              previous={previous?.get(id)}
              isFirst={i === 0}
              isLast={i === exerciseIds.length - 1}
            />
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <Button onClick={() => setSheet("picker")}>
          <Plus className="size-5" aria-hidden /> Add exercises
        </Button>
        <Button variant="ghost" className="text-red-300" onClick={() => setSheet("discard")}>
          Discard workout
        </Button>
      </div>

      {sheet === "picker" && (
        <ExercisePicker excludeIds={exerciseIds} onAdd={(added) => added.forEach((e) => store.addExercise(e))} onClose={() => setSheet(null)} />
      )}
      {sheet === "finish" && <FinishSheet session={session} completed={done.length} onClose={() => setSheet(null)} />}
      {sheet === "discard" && (
        <ConfirmSheet
          title="Discard this workout?"
          confirmLabel="Discard"
          danger
          onConfirm={async () => {
            await store.discard();
            stopRest();
          }}
          onClose={() => setSheet(null)}
        >
          All {done.length} completed sets will be deleted. This can&apos;t be undone.
        </ConfirmSheet>
      )}
    </>
  );
}

type ExerciseCardProps = {
  exerciseId: string;
  session: ActiveSession;
  sets: WorkoutSet[];
  previous: PreviousSet[] | undefined;
  isFirst: boolean;
  isLast: boolean;
};

function ExerciseCard({ exerciseId, session, sets, previous, isFirst, isLast }: ExerciseCardProps) {
  const store = useActiveWorkoutStore();
  const toast = useToast();
  const unit = useUnit();
  const [menuOpen, setMenuOpen] = useState(false);
  const exercise = session.exercises[exerciseId];
  const name = exercise?.name ?? "Exercise";

  function toggle(set: WorkoutSet, last: PreviousSet | undefined) {
    if (set.is_completed) {
      store.updateSet(set.id, { is_completed: false });
      return;
    }
    // Empty fields take the values shown as placeholders.
    const weight = set.weight ?? last?.weight ?? (exercise?.equipment === "Bodyweight" ? 0 : null);
    const reps = set.reps || last?.reps || null;
    if (weight === null || reps === null) {
      toast.error(weight === null ? "Enter a weight first. Use 0 for bodyweight." : "Enter your reps first.");
      return;
    }
    unlockAudio();
    store.updateSet(set.id, { weight, reps, is_completed: true });
    startRest();
  }

  return (
    <section aria-label={name} className="rounded-2xl border border-line bg-card px-2 py-3 sm:px-4">
      <div className="mb-2 flex items-center gap-2 pl-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{name}</h2>
          {exercise && (
            <p className="text-sm text-muted">
              {exercise.muscle_group} · {exercise.equipment}
            </p>
          )}
        </div>
        <Button variant="ghost" size="icon" aria-expanded={menuOpen} aria-label={`${name} options`} onClick={() => setMenuOpen(!menuOpen)}>
          <Ellipsis className="size-5" aria-hidden />
        </Button>
      </div>

      {menuOpen && (
        <div className="mb-3 flex flex-wrap gap-2 px-2">
          <Button size="sm" disabled={isFirst} onClick={() => store.moveExercise(exerciseId, -1)}>
            <ArrowUp className="size-4" aria-hidden /> Move up
          </Button>
          <Button size="sm" disabled={isLast} onClick={() => store.moveExercise(exerciseId, 1)}>
            <ArrowDown className="size-4" aria-hidden /> Move down
          </Button>
          <Button size="sm" variant="danger" onClick={() => store.removeExercise(exerciseId)}>
            <Trash2 className="size-4" aria-hidden /> Remove exercise
          </Button>
        </div>
      )}

      <div aria-hidden className={`${SET_GRID} pb-1 text-center text-xs font-medium text-muted`}>
        <span>Set</span>
        <span>Previous</span>
        <span>{unit}</span>
        <span>Reps</span>
        <span>RPE</span>
        <span>Done</span>
      </div>
      <ol className="flex flex-col gap-1">
        {sets.map((set, i) => (
          <SetRow
            key={set.id}
            set={set}
            previous={previous?.[i]}
            unit={unit}
            exerciseName={name}
            onChange={(patch) => store.updateSet(set.id, patch)}
            onToggle={() => toggle(set, previous?.[i])}
            onRemove={() => store.removeSet(set.id)}
          />
        ))}
      </ol>
      <Button size="sm" className="mt-2 w-full" onClick={() => store.addSet(exerciseId)}>
        <Plus className="size-4" aria-hidden /> Add set
      </Button>
    </section>
  );
}

function FinishSheet({ session, completed, onClose }: { session: ActiveSession; completed: number; onClose: () => void }) {
  const store = useActiveWorkoutStore();
  const toast = useToast();
  const invalidateAll = useInvalidateAll();
  const [name, setName] = useState(session.workout.name);
  const [notes, setNotes] = useState(session.workout.notes ?? "");
  const [elapsedMinutes] = useState(() => Math.max(1, Math.round((Date.now() - new Date(session.workout.started_at).getTime()) / 60_000)));
  const [minutes, setMinutes] = useState<number | null>(elapsedMinutes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const skipped = session.sets.length - completed;

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      store.updateDetails({ name, notes });
      // Unless edited, the database measures the exact duration itself.
      await store.finish(minutes === null || minutes === elapsedMinutes ? null : minutes * 60);
      stopRest();
      toast.success("Workout saved");
      void invalidateAll();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  if (completed === 0) {
    return (
      <Sheet title="Nothing to save yet" onClose={onClose}>
        <p className="text-zinc-300">Tick off at least one set before finishing, or discard the workout.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Finish workout"
      onClose={onClose}
      footer={
        <Button variant="primary" className="flex-1" loading={busy} onClick={finish}>
          Save workout
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {skipped > 0 && (
          <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">
            {skipped} unticked {skipped === 1 ? "set" : "sets"} won&apos;t be saved.
          </p>
        )}
        <Field label="Name">{(id) => <Input id={id} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Duration (minutes)">
          {(id) => <NumberInput id={id} integer maxLength={4} value={minutes} onValue={setMinutes} />}
        </Field>
        <Field label="Notes (optional)">
          {(id) => (
            <textarea id={id} rows={3} maxLength={2000} className={`${inputClass} h-auto py-3`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          )}
        </Field>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

function Elapsed({ since }: { since: string }) {
  const now = useNow(1000);
  return <span>{formatClock((now - new Date(since).getTime()) / 1000)}</span>;
}

function SyncBadge({ sync }: { sync: SyncState }) {
  const [Icon, text, color] = {
    saved: [Cloud, "Saved", "text-emerald-400"] as const,
    saving: [LoaderCircle, "Saving", "text-muted"] as const,
    offline: [CloudOff, "Saved on this device, waiting to sync", "text-amber-400"] as const,
  }[sync];
  return (
    <span role="status" className={`flex min-w-0 items-center gap-1 ${color}`}>
      <Icon className={`size-4 shrink-0 ${sync === "saving" ? "animate-spin" : ""}`} aria-hidden />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** Keeps the screen on during a workout. Phones pause timers once the screen locks. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (cancelled) void next?.release();
        else lock = next ?? null;
      } catch {
        // Unsupported or refused, for example in low-power mode.
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, []);
}
