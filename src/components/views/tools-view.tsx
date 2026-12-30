"use client";

import { useState } from "react";
import { BARS, estimateOneRepMax, loadPlates, PLATES, weightForReps } from "@/lib/calc";
import type { Unit } from "@/lib/types";
import { useUnit } from "../providers/user";
import { Field, NumberInput, Select } from "../ui/fields";
import { Card, CardTitle, PageHeader } from "../ui/layout";

export function ToolsView() {
  const unit = useUnit();
  return (
    <>
      <PageHeader title="Calculators" />
      {/* Remount on unit change so targets and bar weights reset to sensible values. */}
      <div key={unit} className="grid items-start gap-4 lg:grid-cols-2">
        <PlateCalculator unit={unit} />
        <OneRepMaxCalculator unit={unit} />
      </div>
    </>
  );
}

// Competition colours, darkened where needed so labels stay readable. Height follows real plate size.
const PLATE_STYLE: Record<Unit, Record<number, { color: string; height: number }>> = {
  kg: {
    25: { color: "#b91c1c", height: 100 },
    20: { color: "#1d4ed8", height: 100 },
    15: { color: "#a16207", height: 88 },
    10: { color: "#15803d", height: 74 },
    5: { color: "#52525b", height: 58 },
    2.5: { color: "#7f1d1d", height: 48 },
    1.25: { color: "#3f3f46", height: 40 },
  },
  lbs: {
    45: { color: "#1d4ed8", height: 100 },
    35: { color: "#a16207", height: 88 },
    25: { color: "#15803d", height: 74 },
    10: { color: "#52525b", height: 58 },
    5: { color: "#7f1d1d", height: 48 },
    2.5: { color: "#3f3f46", height: 40 },
  },
};

function PlateCalculator({ unit }: { unit: Unit }) {
  const [target, setTarget] = useState<number | null>(unit === "kg" ? 100 : 225);
  const [bar, setBar] = useState(BARS[unit][0]);
  const [available, setAvailable] = useState(PLATES[unit]);
  const goal = Math.min(target ?? 0, 1000);
  const { perSide, loaded, shortfall } = loadPlates(goal, bar, available);
  const counts = available.map((plate) => [plate, perSide.filter((p) => p === plate).length] as const).filter(([, count]) => count > 0);

  return (
    <Card>
      <CardTitle>Plate calculator</CardTitle>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Target (${unit})`}>{(id) => <NumberInput id={id} maxLength={6} value={target} onValue={setTarget} />}</Field>
        <Field label="Bar">
          {(id) => (
            <Select id={id} value={bar} onChange={(e) => setBar(Number(e.target.value))}>
              {BARS[unit].map((b) => (
                <option key={b} value={b}>
                  {b} {unit}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div role="group" aria-label="Plates your gym has" className="mt-4 flex flex-wrap gap-2">
        {PLATES[unit].map((plate) => (
          <button
            key={plate}
            type="button"
            aria-pressed={available.includes(plate)}
            onClick={() =>
              setAvailable((list) => (list.includes(plate) ? list.filter((p) => p !== plate) : PLATES[unit].filter((p) => p === plate || list.includes(p))))
            }
            className="h-10 min-w-12 rounded-lg border border-line px-3 text-sm font-semibold text-zinc-500 line-through aria-pressed:bg-raised aria-pressed:text-white aria-pressed:no-underline"
          >
            {plate}
          </button>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl bg-bg p-4">
        <div className="flex h-28 w-max min-w-full items-center" role="img" aria-label={`One side of the bar: ${perSide.length ? perSide.join(", ") : "no plates"}`}>
          <span className="h-3 w-10 rounded-l bg-zinc-500" />
          <span className="h-9 w-2.5 rounded-sm bg-zinc-400" />
          {perSide.map((plate, i) => {
            const { color, height } = PLATE_STYLE[unit][plate];
            return (
              <span key={i} className="ml-0.5 grid w-8 place-items-center rounded text-xs font-bold text-white" style={{ height: `${height}%`, background: color }}>
                {plate}
              </span>
            );
          })}
          <span className="ml-0.5 h-5 min-w-10 flex-1 rounded-r bg-zinc-500" />
        </div>
      </div>

      <div aria-live="polite" className="mt-4">
        {goal < bar ? (
          <p className="text-sm text-amber-300">The target is lighter than the {bar} {unit} bar.</p>
        ) : (
          <>
            <p className="font-semibold">{counts.length ? `Each side: ${counts.map(([plate, count]) => `${count} × ${plate}`).join(", ")}` : "Just the bar"}</p>
            <p className="mt-0.5 text-sm text-muted">
              Loaded weight: {loaded} {unit}
              {shortfall > 0 && <span className="text-amber-300"> ({shortfall} {unit} short with these plates)</span>}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}

function OneRepMaxCalculator({ unit }: { unit: Unit }) {
  const [weight, setWeight] = useState<number | null>(unit === "kg" ? 80 : 185);
  const [reps, setReps] = useState<number | null>(5);
  const max = weight && reps ? estimateOneRepMax(weight, reps) : null;
  const round = (value: number) => Math.round(value * 10) / 10;

  return (
    <Card>
      <CardTitle hint="Epley formula: weight × (1 + reps ÷ 30)">1RM calculator</CardTitle>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Weight (${unit})`}>{(id) => <NumberInput id={id} maxLength={6} value={weight} onValue={setWeight} />}</Field>
        <Field label="Reps">{(id) => <NumberInput id={id} integer maxLength={2} value={reps} onValue={setReps} />}</Field>
      </div>
      <div aria-live="polite" className="my-5 rounded-xl bg-bg p-4 text-center">
        <p className="text-sm text-muted">Estimated one-rep max</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{max ? `${round(max)} ${unit}` : "–"}</p>
        {reps !== null && reps > 12 && <p className="mt-2 text-sm text-amber-300">Less reliable above 12 reps.</p>}
      </div>
      {max && (
        <table className="w-full text-sm tabular-nums">
          <thead className="text-left text-muted">
            <tr>
              <th scope="col" className="py-1.5 font-medium">Reps</th>
              <th scope="col" className="py-1.5 text-right font-medium">Expected weight</th>
              <th scope="col" className="py-1.5 text-right font-medium">% of 1RM</th>
            </tr>
          </thead>
          <tbody>
            {[2, 3, 5, 8, 10, 12].map((n) => (
              <tr key={n} className="border-t border-line">
                <td className="py-2">{n}</td>
                <td className="py-2 text-right font-semibold">
                  {round(weightForReps(max, n))} {unit}
                </td>
                <td className="py-2 text-right text-muted">{Math.round((weightForReps(max, n) / max) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
