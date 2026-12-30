"use client";

import { Trophy } from "lucide-react";
import { useState } from "react";
import { formatShortDate } from "@/lib/dates";
import { usePersonalRecords } from "@/lib/queries";
import { MUSCLE_GROUPS, type MuscleGroup, type PersonalRecord } from "@/lib/types";
import { formatEstimate, formatVolume, formatWeight } from "@/lib/units";
import { useUnit } from "../providers/user";
import { Select } from "../ui/fields";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from "../ui/layout";

const MAJOR_LIFTS = ["Barbell Back Squat", "Barbell Bench Press", "Deadlift", "Overhead Press", "Barbell Row"];

export function RecordsView() {
  const { data, error, mutate } = usePersonalRecords();
  const [muscle, setMuscle] = useState<MuscleGroup | "">("");

  const rank = (r: PersonalRecord) => {
    const index = MAJOR_LIFTS.indexOf(r.exercise_name);
    return index === -1 ? MAJOR_LIFTS.length : index;
  };
  const shown = data
    ?.filter((r) => !muscle || r.muscle_group === muscle)
    .sort((a, b) => rank(a) - rank(b) || b.best_e1rm - a.best_e1rm || a.exercise_name.localeCompare(b.exercise_name));

  return (
    <>
      <PageHeader
        title="Trophy room"
        description="Your all-time bests, major lifts first"
        action={
          <div className="w-44">
          <Select aria-label="Muscle group" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup | "")}>
            <option value="">All muscles</option>
            {MUSCLE_GROUPS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
          </div>
        }
      />
      {error && !shown ? (
        <Card>
          <ErrorState error={error} onRetry={() => mutate()} />
        </Card>
      ) : !shown ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState title={muscle ? `No ${muscle.toLowerCase()} records yet` : "No records yet"}>Finish a workout and your bests are saved here automatically.</EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((record) => (
            <RecordCard key={record.exercise_id} record={record} major={MAJOR_LIFTS.includes(record.exercise_name)} />
          ))}
        </ul>
      )}
    </>
  );
}

function RecordCard({ record, major }: { record: PersonalRecord; major: boolean }) {
  const unit = useUnit();
  const bodyweight = record.max_weight === 0;
  const rows = bodyweight
    ? [{ label: "Most reps", value: `${record.max_weight_reps} reps`, detail: "Bodyweight", at: record.max_weight_at }]
    : [
        { label: "Best est. 1RM", value: formatEstimate(record.best_e1rm, unit), detail: `${formatWeight(record.best_e1rm_weight, unit)} × ${record.best_e1rm_reps}`, at: record.best_e1rm_at },
        { label: "Heaviest", value: formatWeight(record.max_weight, unit), detail: `× ${record.max_weight_reps}`, at: record.max_weight_at },
        { label: "Top volume set", value: formatVolume(record.best_volume, unit), detail: `${formatWeight(record.best_volume_weight, unit)} × ${record.best_volume_reps}`, at: record.best_volume_at },
      ];

  return (
    <li className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{record.exercise_name}</h2>
          <p className="text-sm text-muted">
            {record.muscle_group} · {record.equipment}
          </p>
        </div>
        {major && <Trophy className="size-5 shrink-0 text-amber-400" aria-label="Major lift" />}
      </div>
      <dl className="flex flex-col gap-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
            <dt className="text-sm text-muted">{row.label}</dt>
            <dd className="text-right">
              <span className="block font-bold tabular-nums">{row.value}</span>
              <span className="block text-xs text-muted tabular-nums">
                {row.detail} · {formatShortDate(row.at)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
