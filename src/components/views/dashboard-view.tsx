"use client";

import { CalendarCheck, Clock, Dumbbell, Flame, Weight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatDuration } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useExerciseHistory, useLifetimeVolume, usePersonalRecords, useRecentExerciseSessions, useRecentWorkouts } from "@/lib/queries";
import { dashboardTotals, setsPerMuscle, weeklyVolume } from "@/lib/stats";
import type { PersonalRecord } from "@/lib/types";
import { formatVolume } from "@/lib/units";
import { MuscleChart } from "../charts/muscle-chart";
import { StrengthChart } from "../charts/strength-chart";
import { VolumeChart } from "../charts/volume-chart";
import { useActiveWorkout } from "../providers/active-workout";
import { useUnit } from "../providers/user";
import { Select } from "../ui/fields";
import { Card, CardTitle, EmptyState, ErrorState, PageHeader, Skeleton } from "../ui/layout";

const FAVOURITES = ["Barbell Bench Press", "Barbell Back Squat", "Deadlift", "Overhead Press"];
const linkButton = "inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-500 px-4 font-semibold text-emerald-950 hover:bg-emerald-400";

export function DashboardView() {
  const unit = useUnit();
  const now = useNow(60_000);
  const { session } = useActiveWorkout();
  const recent = useRecentWorkouts();
  const lifetime = useLifetimeVolume();

  if (recent.error && !recent.data) {
    return (
      <Card>
        <ErrorState error={recent.error} onRetry={() => recent.mutate()} />
      </Card>
    );
  }

  const today = new Date(now);
  const totals = recent.data && dashboardTotals(recent.data, today);

  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <Link href="/workout" className={linkButton}>
            <Dumbbell className="size-5" aria-hidden /> {session ? "Resume workout" : "Start workout"}
          </Link>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi icon={CalendarCheck} label="Workouts this month" value={totals && String(totals.workoutsThisMonth)} />
        <Kpi
          icon={Weight}
          label="Total volume lifted"
          value={lifetime.data === undefined ? undefined : formatVolume(lifetime.data, unit)}
          detail={totals && `${formatVolume(totals.volumeThisMonth, unit)} this month`}
        />
        <Kpi icon={Flame} label="Current streak" value={totals && `${totals.streak} ${totals.streak === 1 ? "day" : "days"}`} />
        <Kpi icon={Clock} label="Active time this week" value={totals && formatDuration(totals.activeSecondsThisWeek)} />
      </div>

      {recent.data?.length === 0 && lifetime.data === 0 ? (
        <Card>
          <EmptyState
            title="Your charts start with your first workout"
            action={
              <Link href="/settings" className="font-semibold text-emerald-400 hover:text-emerald-300">
                Or load demo history in Settings
              </Link>
            }
          >
            Log a session and your strength, volume and muscle balance will show up here.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <StrengthCard />
          <Card>
            <CardTitle hint={`Sets × reps × weight, last 8 weeks (${unit})`}>Weekly volume</CardTitle>
            {recent.data ? <VolumeChart weeks={weeklyVolume(recent.data, today, 8)} unit={unit} /> : <Skeleton className="h-64" />}
          </Card>
          <MuscleCard />
        </div>
      )}
    </>
  );
}

function Kpi({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: string | undefined; detail?: string }) {
  return (
    <Card>
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon className="size-4 shrink-0 text-emerald-400" aria-hidden />
        {label}
      </p>
      {value === undefined ? <Skeleton className="mt-2 h-8 w-24" /> : <p className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">{value}</p>}
      {detail && <p className="mt-0.5 text-sm text-muted">{detail}</p>}
    </Card>
  );
}

function defaultExercise(records: PersonalRecord[]) {
  for (const name of FAVOURITES) {
    const match = records.find((r) => r.exercise_name === name);
    if (match) return match.exercise_id;
  }
  return records[0]?.exercise_id ?? null;
}

function StrengthCard() {
  const unit = useUnit();
  const [chosen, setChosen] = useState<string | null>(null);
  const records = usePersonalRecords();
  const selected = chosen ?? (records.data ? defaultExercise(records.data) : null);
  const history = useExerciseHistory(selected);
  const error = records.error ?? history.error;

  return (
    <Card className="lg:col-span-2">
      <CardTitle
        hint={`Best set of each session (${unit})`}
        action={
          records.data && records.data.length > 0 && (
            <Select aria-label="Exercise" className="w-full sm:w-64" value={selected ?? ""} onChange={(e) => setChosen(e.target.value)}>
              {[...records.data]
                .sort((a, b) => a.exercise_name.localeCompare(b.exercise_name))
                .map((r) => (
                  <option key={r.exercise_id} value={r.exercise_id}>
                    {r.exercise_name}
                  </option>
                ))}
            </Select>
          )
        }
      >
        Strength progression
      </CardTitle>
      {error && !history.data ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void records.mutate();
            void history.mutate();
          }}
        />
      ) : history.data?.length ? (
        <StrengthChart sessions={history.data} unit={unit} />
      ) : records.data?.length === 0 || history.data ? (
        <EmptyState title="No sets logged yet" />
      ) : (
        <Skeleton className="h-64" />
      )}
    </Card>
  );
}

function MuscleCard() {
  const { data, error, mutate } = useRecentExerciseSessions(30);
  return (
    <Card>
      <CardTitle hint="Completed sets, last 30 days">Muscle groups</CardTitle>
      {error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : !data ? (
        <Skeleton className="h-64" />
      ) : data.length === 0 ? (
        <EmptyState title="No sets in the last 30 days" />
      ) : (
        <MuscleChart muscles={setsPerMuscle(data)} />
      )}
    </Card>
  );
}
