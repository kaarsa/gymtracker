"use client";

import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import type { SetPatch } from "@/lib/active-workout-store";
import type { PreviousSet, Unit, WorkoutSet } from "@/lib/types";
import { fromKg, roundWeight, toKg, weightText } from "@/lib/units";
import { Button } from "../ui/button";
import { NumberInput } from "../ui/fields";

export const SET_GRID = "grid grid-cols-[2.25rem_minmax(0,1fr)_4.25rem_3.25rem_3.25rem_3rem] items-center gap-1.5 sm:grid-cols-[3rem_minmax(0,1fr)_6rem_5rem_5rem_3.5rem] sm:gap-3";

const RPE_OPTIONS = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5, 4, 3, 2, 1];

type SetRowProps = {
  set: WorkoutSet;
  previous: PreviousSet | undefined;
  unit: Unit;
  exerciseName: string;
  onChange: (patch: SetPatch) => void;
  onToggle: () => void;
  onRemove: () => void;
};

export function SetRow({ set, previous, unit, exerciseName, onChange, onToggle, onRemove }: SetRowProps) {
  const [open, setOpen] = useState(false);
  const label = `${exerciseName} set ${set.set_number}`;
  const cell = "h-12 rounded-lg px-1 text-center font-semibold";

  return (
    <li className={`rounded-xl py-1 transition-colors ${set.is_completed ? "bg-emerald-500/10" : ""}`}>
      <div className={SET_GRID}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${label} options`}
          onClick={() => setOpen(!open)}
          className="h-12 rounded-lg font-semibold text-muted underline decoration-zinc-600 decoration-dotted underline-offset-4"
        >
          {set.set_number}
        </button>
        <button
          type="button"
          disabled={!previous || set.is_completed}
          aria-label={previous ? `Use previous for ${label}: ${weightText(previous.weight, unit)} ${unit} for ${previous.reps} reps` : `No previous for ${label}`}
          onClick={() => previous && onChange({ weight: previous.weight, reps: previous.reps })}
          className="h-12 min-w-0 rounded-lg text-center text-sm leading-tight text-muted tabular-nums enabled:hover:text-white"
        >
          {previous ? (
            <>
              <span className="inline-block">{weightText(previous.weight, unit)}</span> <span className="inline-block">× {previous.reps}</span>
            </>
          ) : (
            "–"
          )}
        </button>
        <NumberInput
          aria-label={`${label} weight in ${unit}`}
          className={cell}
          maxLength={7}
          value={set.weight === null ? null : roundWeight(fromKg(set.weight, unit), unit)}
          placeholder={previous ? weightText(previous.weight, unit) : ""}
          onValue={(value) => onChange({ weight: value === null ? null : toKg(value, unit) })}
        />
        <NumberInput
          integer
          aria-label={`${label} reps`}
          className={cell}
          maxLength={4}
          value={set.reps}
          placeholder={previous ? String(previous.reps) : ""}
          onValue={(reps) => onChange({ reps })}
        />
        <select
          aria-label={`${label} RPE`}
          value={set.rpe ?? ""}
          onChange={(e) => onChange({ rpe: e.target.value ? Number(e.target.value) : null })}
          className={`${cell} w-full min-w-0 appearance-none border border-line bg-bg text-base text-zinc-50 focus:border-emerald-500 focus:outline-none`}
        >
          <option value="">–</option>
          {RPE_OPTIONS.map((rpe) => (
            <option key={rpe} value={rpe}>
              {rpe}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={set.is_completed}
          aria-label={`Complete ${label}`}
          onClick={onToggle}
          className="grid h-12 place-items-center rounded-lg bg-raised text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95 aria-pressed:bg-emerald-500 aria-pressed:text-emerald-950"
        >
          <Check className="size-6" strokeWidth={3} aria-hidden />
        </button>
      </div>
      {open && (
        <div className="flex justify-end px-1 pt-2">
          <Button size="sm" variant="danger" onClick={onRemove}>
            <Trash2 className="size-4" aria-hidden /> Delete set {set.set_number}
          </Button>
        </div>
      )}
    </li>
  );
}
