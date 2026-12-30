"use client";

import { Check, Plus, Search } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useSWRConfig } from "swr";
import { errorMessage } from "@/lib/errors";
import { createExercise, useExercises } from "@/lib/queries";
import { EQUIPMENT, MUSCLE_GROUPS, type Equipment, type Exercise, type MuscleGroup } from "@/lib/types";
import { useUser } from "../providers/user";
import { Button } from "../ui/button";
import { Field, Input, Select } from "../ui/fields";
import { EmptyState, ErrorState, Skeleton } from "../ui/layout";
import { Sheet } from "../ui/sheet";

type PickerProps = { excludeIds: string[]; onAdd: (exercises: Exercise[]) => void; onClose: () => void };

export function ExercisePicker({ excludeIds, onAdd, onClose }: PickerProps) {
  const { data: exercises, error, mutate } = useExercises();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | "">("");
  const [equipment, setEquipment] = useState<Equipment | "">("");
  const [selected, setSelected] = useState<Exercise[]>([]);
  const [creating, setCreating] = useState(false);

  const matches = useMemo(() => {
    // Every word must match, in any order: "press incline" finds "Incline Dumbbell Press".
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return exercises?.filter(
      (e) =>
        (!muscle || e.muscle_group === muscle) &&
        (!equipment || e.equipment === equipment) &&
        words.every((word) => e.name.toLowerCase().includes(word)),
    );
  }, [exercises, query, muscle, equipment]);

  function toggle(exercise: Exercise) {
    setSelected((list) => (list.some((e) => e.id === exercise.id) ? list.filter((e) => e.id !== exercise.id) : [...list, exercise]));
  }

  if (creating) {
    return (
      <CreateExercise
        initialName={query}
        onClose={() => setCreating(false)}
        onCreated={(exercise) => {
          setSelected((list) => [...list, exercise]);
          setQuery("");
          setMuscle("");
          setEquipment("");
          setCreating(false);
        }}
      />
    );
  }

  return (
    <Sheet
      title="Add exercises"
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-5" aria-hidden /> New
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            disabled={selected.length === 0}
            onClick={() => {
              onAdd(selected);
              onClose();
            }}
          >
            {selected.length ? `Add ${selected.length} ${selected.length === 1 ? "exercise" : "exercises"}` : "Select exercises"}
          </Button>
        </>
      }
    >
      <div className="sticky top-0 z-10 -mx-1 flex flex-col gap-2 bg-card px-1 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted" aria-hidden />
          <Input type="search" aria-label="Search exercises" placeholder="Search" className="pl-10" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select aria-label="Muscle group" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup | "")}>
            <option value="">All muscles</option>
            {MUSCLE_GROUPS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
          <Select aria-label="Equipment" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment | "")}>
            <option value="">All equipment</option>
            {EQUIPMENT.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
        </div>
      </div>

      {error && !exercises ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : !matches ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <EmptyState title="No matching exercises" action={<Button onClick={() => setCreating(true)}>Create {query ? `“${query}”` : "an exercise"}</Button>} />
      ) : (
        <ul className="flex flex-col">
          {matches.map((exercise) => {
            const added = excludeIds.includes(exercise.id);
            const isSelected = selected.some((e) => e.id === exercise.id);
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  disabled={added}
                  aria-pressed={isSelected}
                  onClick={() => toggle(exercise)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-raised disabled:cursor-default disabled:opacity-50 aria-pressed:bg-emerald-500/10"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{exercise.name}</span>
                    <span className="block text-sm text-muted">
                      {exercise.muscle_group} · {exercise.equipment}
                      {exercise.is_custom && " · Custom"}
                      {added && " · Added"}
                    </span>
                  </span>
                  {isSelected && <Check className="size-5 text-emerald-400" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

function CreateExercise({ initialName, onCreated, onClose }: { initialName: string; onCreated: (e: Exercise) => void; onClose: () => void }) {
  const user = useUser();
  const { mutate } = useSWRConfig();
  const [name, setName] = useState(initialName);
  const [muscle, setMuscle] = useState<MuscleGroup>("Chest");
  const [equipment, setEquipment] = useState<Equipment>("Barbell");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const exercise = await createExercise(user.id, { name: name.trim(), muscle_group: muscle, equipment });
      void mutate("exercises");
      onCreated(exercise);
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Sheet title="New exercise" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Name">{(id) => <Input id={id} required maxLength={80} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Muscle group">
          {(id) => (
            <Select id={id} value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup)}>
              {MUSCLE_GROUPS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Equipment">
          {(id) => (
            <Select id={id} value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
              {EQUIPMENT.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </Select>
          )}
        </Field>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" loading={busy}>
          Create exercise
        </Button>
      </form>
    </Sheet>
  );
}
