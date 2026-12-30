import { errorMessage } from "./errors";
import { newId } from "./id";
import type { BrowserClient } from "./supabase/client";
import type { Exercise, Workout, WorkoutSet } from "./types";

/**
 * The live workout. Every change is applied on screen first, mirrored to localStorage
 * in the same tick, then sent to Supabase in the background. Unsent changes survive a
 * refresh, a closed tab or a gym with no signal, and are retried until they land.
 */

export type ActiveSession = {
  workout: Workout;
  sets: WorkoutSet[];
  exercises: Record<string, Exercise>;
};

export type SyncState = "saved" | "saving" | "offline";

export type ActiveSnapshot = {
  ready: boolean;
  session: ActiveSession | null;
  sync: SyncState;
};

export type PlannedExercise = {
  exercise: Exercise;
  sets: { weight: number | null; reps: number | null }[];
};

export type SetPatch = Partial<Pick<WorkoutSet, "weight" | "reps" | "rpe" | "is_completed">>;

type Mirror = ActiveSession & { dirty: string[]; deleted: string[]; metaDirty: boolean };

const SAVE_DELAY = 400;
const MAX_RETRY_DELAY = 30_000;
const ENDED_ELSEWHERE = "ended_elsewhere";

const mirrorKey = (userId: string) => `gym:active:${userId}`;

export function clearActiveMirror(userId: string) {
  localStorage.removeItem(mirrorKey(userId));
}

function clamp(value: number | null, min: number, max: number) {
  return value === null ? null : Math.min(max, Math.max(min, value));
}

/** Keeps a row within the database's constraints so one bad value can never block the queue. */
function sanitize(set: WorkoutSet): WorkoutSet {
  const weight = clamp(set.weight, 0, 5000);
  const reps = clamp(set.reps === null ? null : Math.round(set.reps), 0, 1000);
  return {
    ...set,
    weight,
    reps,
    rpe: clamp(set.rpe, 1, 10),
    is_completed: set.is_completed && weight !== null && reps !== null && reps > 0,
  };
}

export class ActiveWorkoutStore {
  private snapshot: ActiveSnapshot = { ready: false, session: null, sync: "saved" };
  private listeners = new Set<() => void>();
  /** Set id -> the revision of its latest unsaved change. */
  private dirty = new Map<string, number>();
  private deleted = new Set<string>();
  private metaRevision = 0; // 0 = name and notes are saved
  private revision = 0;
  private flushing: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retryDelay = 2000;

  constructor(
    private readonly supabase: BrowserClient,
    private readonly userId: string,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  /** Loads local state, then the server's, and keeps both in step. Returns a cleanup function. */
  connect() {
    this.restoreMirror();
    void this.refresh();
    const resume = () => {
      if (document.visibilityState === "visible") void this.refresh();
    };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
      if (this.timer) clearTimeout(this.timer);
    };
  }

  // ---- Actions -------------------------------------------------------------

  async start(name: string, plan: PlannedExercise[]) {
    if (this.snapshot.session) throw new Error("You already have a workout in progress.");
    const { data: workout, error } = await this.supabase
      .from("workouts")
      .insert({ id: newId(), user_id: this.userId, name, started_at: new Date().toISOString() })
      .select()
      .single();
    if (error) {
      if (error.code === "23505") {
        await this.refresh();
        throw new Error("You already have a workout in progress. It is open now.");
      }
      throw error;
    }

    const exercises: Record<string, Exercise> = {};
    const sets: WorkoutSet[] = [];
    plan.forEach(({ exercise, sets: planned }, order) => {
      exercises[exercise.id] = exercise;
      planned.forEach((p, i) => sets.push(this.createSet(workout.id, exercise.id, order, i + 1, p.weight, p.reps)));
    });
    this.resetQueue();
    this.change({ workout, exercises, sets }, sets);
  }

  addExercise(exercise: Exercise) {
    const session = this.requireSession();
    if (session.sets.some((s) => s.exercise_id === exercise.id)) return;
    const order = Math.max(-1, ...session.sets.map((s) => s.exercise_order)) + 1;
    const added = [1, 2, 3].map((n) => this.createSet(session.workout.id, exercise.id, order, n, null, null));
    this.change(
      { ...session, exercises: { ...session.exercises, [exercise.id]: exercise }, sets: [...session.sets, ...added] },
      added,
    );
  }

  removeExercise(exerciseId: string) {
    const session = this.requireSession();
    this.markDeleted(session.sets.filter((s) => s.exercise_id === exerciseId));
    this.change({ ...session, sets: session.sets.filter((s) => s.exercise_id !== exerciseId) }, []);
  }

  moveExercise(exerciseId: string, direction: -1 | 1) {
    const session = this.requireSession();
    const order = exerciseIdsInOrder(session.sets);
    const from = order.indexOf(exerciseId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= order.length) return;
    [order[from], order[to]] = [order[to], order[from]];
    const sets = session.sets.map((s) => ({ ...s, exercise_order: order.indexOf(s.exercise_id) }));
    this.change({ ...session, sets }, sets.filter((s, i) => s.exercise_order !== session.sets[i].exercise_order));
  }

  addSet(exerciseId: string) {
    const session = this.requireSession();
    const siblings = setsForExercise(session.sets, exerciseId);
    const last = siblings.at(-1);
    if (!last) return;
    const added = this.createSet(session.workout.id, exerciseId, last.exercise_order, last.set_number + 1, last.weight, last.reps);
    this.change({ ...session, sets: [...session.sets, added] }, [added]);
  }

  removeSet(setId: string) {
    const session = this.requireSession();
    const removed = session.sets.find((s) => s.id === setId);
    if (!removed) return;
    this.markDeleted([removed]);
    const changed: WorkoutSet[] = [];
    const sets = session.sets
      .filter((s) => s.id !== setId)
      .map((s) => {
        if (s.exercise_id !== removed.exercise_id || s.set_number < removed.set_number) return s;
        const renumbered = { ...s, set_number: s.set_number - 1 };
        changed.push(renumbered);
        return renumbered;
      });
    this.change({ ...session, sets }, changed);
  }

  updateSet(setId: string, patch: SetPatch) {
    const session = this.requireSession();
    const current = session.sets.find((s) => s.id === setId);
    if (!current) return;
    const updated = sanitize({ ...current, ...patch });
    this.change({ ...session, sets: session.sets.map((s) => (s.id === setId ? updated : s)) }, [updated]);
  }

  updateDetails(details: { name?: string; notes?: string }) {
    const session = this.requireSession();
    const workout = { ...session.workout };
    if (details.name?.trim()) workout.name = details.name.trim().slice(0, 80);
    if (details.notes !== undefined) workout.notes = details.notes.trim().slice(0, 2000) || null;
    this.metaRevision = ++this.revision;
    this.change({ ...session, workout }, []);
  }

  /** `durationSeconds` overrides the elapsed time, for workouts left running by mistake. */
  async finish(durationSeconds: number | null): Promise<Workout> {
    const { workout } = this.requireSession();
    await this.flushAll();
    const { data, error } = await this.supabase.rpc("finish_workout", {
      p_workout_id: workout.id,
      p_duration_seconds: durationSeconds,
    });
    if (error) throw error;
    this.close();
    return data;
  }

  async discard() {
    const { workout } = this.requireSession();
    // Let a save in progress settle first, so it cannot race the delete.
    await this.flushing?.catch(() => undefined);
    const { error } = await this.supabase.from("workouts").delete().eq("id", workout.id);
    if (error) throw error;
    this.close();
  }

  // ---- Local state ---------------------------------------------------------

  private requireSession(): ActiveSession {
    if (!this.snapshot.session) throw new Error("No workout in progress.");
    return this.snapshot.session;
  }

  private createSet(
    workoutId: string,
    exerciseId: string,
    order: number,
    number: number,
    weight: number | null,
    reps: number | null,
  ): WorkoutSet {
    return {
      id: newId(),
      workout_id: workoutId,
      exercise_id: exerciseId,
      exercise_order: order,
      set_number: number,
      weight,
      reps,
      rpe: null,
      is_completed: false,
      created_at: new Date().toISOString(),
    };
  }

  private markDeleted(sets: WorkoutSet[]) {
    for (const set of sets) {
      this.dirty.delete(set.id);
      this.deleted.add(set.id);
    }
  }

  private change(session: ActiveSession, changedSets: WorkoutSet[]) {
    this.revision += 1;
    for (const set of changedSets) this.dirty.set(set.id, this.revision);
    this.publish({ ready: true, session, sync: this.snapshot.sync === "offline" ? "offline" : "saving" });
    this.writeMirror();
    this.schedule(SAVE_DELAY);
  }

  private close() {
    this.revision += 1;
    this.resetQueue();
    this.publish({ ready: true, session: null, sync: "saved" });
    clearActiveMirror(this.userId);
  }

  private resetQueue() {
    this.dirty.clear();
    this.deleted.clear();
    this.metaRevision = 0;
    this.retryDelay = 2000;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private publish(next: ActiveSnapshot) {
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }

  private hasUnsaved() {
    return this.dirty.size > 0 || this.deleted.size > 0 || this.metaRevision > 0;
  }

  private writeMirror() {
    const { session } = this.snapshot;
    if (!session) return clearActiveMirror(this.userId);
    const mirror: Mirror = {
      ...session,
      dirty: [...this.dirty.keys()],
      deleted: [...this.deleted],
      metaDirty: this.metaRevision > 0,
    };
    try {
      localStorage.setItem(mirrorKey(this.userId), JSON.stringify(mirror));
    } catch {
      // Storage full or blocked: Supabase remains the source of truth.
    }
  }

  private restoreMirror() {
    if (this.snapshot.session) return;
    try {
      const raw = localStorage.getItem(mirrorKey(this.userId));
      if (!raw) return;
      const { dirty, deleted, metaDirty, ...session } = JSON.parse(raw) as Mirror;
      this.revision += 1;
      dirty.forEach((id) => this.dirty.set(id, this.revision));
      deleted.forEach((id) => this.deleted.add(id));
      this.metaRevision = metaDirty ? this.revision : 0;
      this.publish({ ready: true, session, sync: this.hasUnsaved() ? "saving" : "saved" });
    } catch {
      clearActiveMirror(this.userId);
    }
  }

  // ---- Sync ----------------------------------------------------------------

  private schedule(delay: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush().catch(() => undefined); // flush() has already scheduled the retry
    }, delay);
  }

  /** Sends pending changes. Concurrent calls share one request. */
  private flush(): Promise<void> {
    this.flushing ??= this.send().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async flushAll() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    // A save already in flight may predate the latest change, so repeat until clean.
    while (this.flushing || this.hasUnsaved()) await this.flush();
  }

  private async send() {
    const { session } = this.snapshot;
    if (!session || !this.hasUnsaved()) return;
    const workoutId = session.workout.id;
    const sentDirty = new Map(this.dirty);
    const sentDeleted = [...this.deleted];
    const sentMeta = this.metaRevision;

    try {
      // Also proves the workout is still open: no row comes back once another device ends it.
      const { name, notes } = session.workout;
      const { data: open, error: openError } = await this.supabase
        .from("workouts")
        .update(sentMeta ? { name, notes } : { ended_at: null })
        .eq("id", workoutId)
        .is("ended_at", null)
        .select("id");
      if (openError) throw openError;
      if (open.length === 0) throw { code: ENDED_ELSEWHERE, message: "This workout was ended on another device." };
      if (sentDeleted.length) {
        const { error } = await this.supabase.from("workout_sets").delete().in("id", sentDeleted);
        if (error) throw error;
      }
      const rows = session.sets.filter((s) => sentDirty.has(s.id));
      if (rows.length) {
        const { error } = await this.supabase.from("workout_sets").upsert(rows);
        if (error) throw error;
      }
    } catch (error) {
      if (this.snapshot.session?.workout.id !== workoutId) return;
      this.publish({ ...this.snapshot, sync: "offline" });
      if ((error as { code?: string }).code === ENDED_ELSEWHERE) {
        void this.refresh();
      } else {
        this.schedule(this.retryDelay);
        this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_DELAY);
      }
      throw new Error(`Could not save your sets. ${errorMessage(error)}`);
    }

    if (this.snapshot.session?.workout.id !== workoutId) return;
    // Rows edited while the request was in flight keep their newer revision and stay queued.
    for (const [id, revision] of sentDirty) if (this.dirty.get(id) === revision) this.dirty.delete(id);
    sentDeleted.forEach((id) => this.deleted.delete(id));
    if (this.metaRevision === sentMeta) this.metaRevision = 0;
    this.retryDelay = 2000;
    this.publish({ ...this.snapshot, sync: this.hasUnsaved() ? "saving" : "saved" });
    this.writeMirror();
    if (this.hasUnsaved() && !this.timer) this.schedule(SAVE_DELAY);
  }

  /** Pulls the active workout from Supabase and layers any unsent local changes on top. */
  async refresh() {
    const startRevision = this.revision;
    const { data: workout, error } = await this.supabase.from("workouts").select().is("ended_at", null).maybeSingle();
    if (error) return this.refreshFailed();

    let sets: WorkoutSet[] = [];
    let exercises: Exercise[] = [];
    if (workout) {
      const setsResult = await this.supabase.from("workout_sets").select().eq("workout_id", workout.id);
      if (setsResult.error) return this.refreshFailed();
      sets = setsResult.data;
      const ids = [...new Set(sets.map((s) => s.exercise_id))];
      if (ids.length) {
        const exercisesResult = await this.supabase.from("exercises").select().in("id", ids);
        if (exercisesResult.error) return this.refreshFailed();
        exercises = exercisesResult.data;
      }
    }

    // The user changed something, or a save ran, while we were reading: this copy may be stale.
    if (this.revision !== startRevision || this.flushing) {
      if (!this.snapshot.ready) this.publish({ ...this.snapshot, ready: true });
      return;
    }

    const local = this.snapshot.session;
    if (local && local.workout.id !== workout?.id) {
      if (this.hasUnsaved() && !(await this.reconcileEnded(local))) return this.refreshFailed();
      if (this.snapshot.session !== local) return;
      this.close();
    }
    if (!workout) {
      this.publish({ ready: true, session: null, sync: "saved" });
      return;
    }

    const current = this.snapshot.session;
    const localSets = current?.sets.filter((s) => this.dirty.has(s.id)) ?? [];
    const merged = [...sets.filter((s) => !this.deleted.has(s.id) && !this.dirty.has(s.id)), ...localSets];
    this.publish({
      ready: true,
      session: {
        workout: current && this.metaRevision ? { ...workout, name: current.workout.name, notes: current.workout.notes } : workout,
        sets: merged,
        exercises: { ...current?.exercises, ...Object.fromEntries(exercises.map((e) => [e.id, e])) },
      },
      sync: this.hasUnsaved() ? "saving" : "saved",
    });
    this.writeMirror();
    if (this.hasUnsaved()) this.schedule(0);
  }

  private refreshFailed() {
    this.publish({ ...this.snapshot, ready: true, sync: this.hasUnsaved() ? "offline" : this.snapshot.sync });
    if (this.hasUnsaved()) this.schedule(this.retryDelay);
  }

  /**
   * The local workout was ended on another device while this one still held unsent sets.
   * Adds the completed ones to the finished workout. Returns false if it should be retried.
   */
  private async reconcileEnded(local: ActiveSession): Promise<boolean> {
    const id = local.workout.id;
    const { data, error } = await this.supabase.from("workouts").select("id").eq("id", id).maybeSingle();
    if (error) return false;
    const rows = local.sets.filter((s) => this.dirty.has(s.id) && s.is_completed);
    if (!data || rows.length === 0) return true;
    const upsert = await this.supabase.from("workout_sets").upsert(rows);
    if (upsert.error) return false;
    const finish = await this.supabase.rpc("finish_workout", { p_workout_id: id, p_duration_seconds: null });
    return !finish.error;
  }
}

/** Distinct exercise ids in display order. */
export function exerciseIdsInOrder(sets: Pick<WorkoutSet, "exercise_id" | "exercise_order">[]): string[] {
  return [...new Set([...sets].sort((a, b) => a.exercise_order - b.exercise_order).map((s) => s.exercise_id))];
}

export function setsForExercise<T extends Pick<WorkoutSet, "exercise_id" | "set_number">>(sets: T[], exerciseId: string): T[] {
  return sets.filter((s) => s.exercise_id === exerciseId).sort((a, b) => a.set_number - b.set_number);
}
