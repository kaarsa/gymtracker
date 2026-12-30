"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { errorMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Exercise } from "@/lib/types";
import { useToast } from "../providers/toast";
import { Button } from "../ui/button";
import { Field, Input, NumberInput } from "../ui/fields";
import { Sheet } from "../ui/sheet";
import { ExercisePicker } from "./exercise-picker";

type Item = { exercise: Exercise; sets: number | null; reps: number | null };

export type TemplateDraft = { id: string | null; name: string; description: string; items: Item[] };

export function TemplateEditor({ draft, onClose }: { draft: TemplateDraft; onClose: () => void }) {
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const [name, setName] = useState(draft.name);
  const [description, setDescription] = useState(draft.description);
  const [items, setItems] = useState(draft.items);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (index: number, change: Partial<Item>) => setItems((list) => list.map((item, i) => (i === index ? { ...item, ...change } : item)));
  const move = (index: number, by: number) =>
    setItems((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  async function save() {
    if (!name.trim()) return setError("Give the routine a name.");
    if (items.length === 0) return setError("Add at least one exercise.");
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = await createClient().rpc("save_template", {
        p_template_id: draft.id,
        p_name: name.trim(),
        p_description: description.trim() || null,
        p_exercises: items.map((item) => ({
          exercise_id: item.exercise.id,
          target_sets: Math.min(20, Math.max(1, item.sets ?? 3)),
          target_reps: Math.min(100, Math.max(1, item.reps ?? 10)),
        })),
      });
      if (failure) throw failure;
      await mutate("templates");
      toast.success("Routine saved");
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet
        title={draft.id ? "Edit routine" : "New routine"}
        onClose={onClose}
        footer={
          <Button variant="primary" className="flex-1" loading={busy} onClick={save}>
            Save routine
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name">{(id) => <Input id={id} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Description (optional)">
            {(id) => <Input id={id} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li key={item.exercise.id} className="rounded-xl border border-line bg-bg p-3">
                <div className="flex items-center gap-1">
                  <p className="min-w-0 flex-1 truncate font-medium">{item.exercise.name}</p>
                  <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${item.exercise.name} up`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${item.exercise.name} down`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setItems((list) => list.filter((_, n) => n !== i))} aria-label={`Remove ${item.exercise.name}`}>
                    <X className="size-4" aria-hidden />
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 text-sm text-muted">
                    Sets
                    <NumberInput integer maxLength={2} value={item.sets} onValue={(sets) => patch(i, { sets })} />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-muted">
                    Reps
                    <NumberInput integer maxLength={3} value={item.reps} onValue={(reps) => patch(i, { reps })} />
                  </label>
                </div>
              </li>
            ))}
          </ul>
          <Button onClick={() => setPicking(true)}>
            <Plus className="size-5" aria-hidden /> Add exercises
          </Button>
          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}
        </div>
      </Sheet>
      {picking && (
        <ExercisePicker
          excludeIds={items.map((item) => item.exercise.id)}
          onAdd={(added) => setItems((list) => [...list, ...added.map((exercise) => ({ exercise, sets: 3, reps: 10 }))])}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}
