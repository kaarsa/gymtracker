"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { dayKey, formatLongDate } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { useBodyMetrics } from "@/lib/queries";
import { createClient } from "@/lib/supabase/client";
import type { BodyMetric } from "@/lib/types";
import { fromKg, toKg } from "@/lib/units";
import { TrendChart } from "../charts/body-chart";
import { SERIES } from "../charts/chart-kit";
import { useToast } from "../providers/toast";
import { useUnit, useUser } from "../providers/user";
import { Button } from "../ui/button";
import { Field, Input, NumberInput } from "../ui/fields";
import { Card, CardTitle, EmptyState, ErrorState, PageHeader, Skeleton } from "../ui/layout";
import { ConfirmSheet } from "../ui/sheet";

export function BodyView() {
  const unit = useUnit();
  const { data, error, mutate } = useBodyMetrics();
  const [deleting, setDeleting] = useState<BodyMetric | null>(null);

  const weight = (kg: number) => `${fromKg(kg, unit).toFixed(1)} ${unit}`;
  const oldestFirst = [...(data ?? [])].reverse();
  const time = (m: BodyMetric) => new Date(m.recorded_at).getTime();
  const fat = oldestFirst.flatMap((m) => (m.body_fat_pct === null ? [] : [{ time: time(m), value: m.body_fat_pct }]));

  return (
    <>
      <PageHeader title="Body metrics" />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <LogForm onSaved={() => mutate()} />
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          {error && !data ? (
            <Card>
              <ErrorState error={error} onRetry={() => mutate()} />
            </Card>
          ) : !data ? (
            <Skeleton className="h-72" />
          ) : data.length === 0 ? (
            <Card>
              <EmptyState title="No measurements yet">Log your weight a few times a week to see the trend instead of the daily noise.</EmptyState>
            </Card>
          ) : (
            <>
              <Card>
                <CardTitle hint={`Latest ${weight(data[0].weight)}`}>Bodyweight ({unit})</CardTitle>
                <TrendChart points={oldestFirst.map((m) => ({ time: time(m), value: fromKg(m.weight, unit) }))} color={SERIES.primary} label="bodyweight" format={(v) => `${v.toFixed(1)} ${unit}`} />
              </Card>
              {fat.length > 0 && (
                <Card>
                  <CardTitle hint={`Latest ${fat.at(-1)!.value}%`}>Body fat (%)</CardTitle>
                  <TrendChart points={fat} color={SERIES.secondary} label="body fat" format={(v) => `${v}%`} />
                </Card>
              )}
              <Card>
                <CardTitle>Entries</CardTitle>
                <ul className="-my-2 max-h-96 overflow-y-auto">
                  {data.map((metric) => (
                    <li key={metric.id} className="flex items-center gap-3 border-b border-line py-1 text-sm last:border-0">
                      <span className="flex-1 text-muted">{formatLongDate(metric.recorded_at)}</span>
                      <span className="font-semibold tabular-nums">{weight(metric.weight)}</span>
                      <span className="w-14 text-right text-muted tabular-nums">{metric.body_fat_pct === null ? "–" : `${metric.body_fat_pct}%`}</span>
                      <Button variant="ghost" size="icon" aria-label={`Delete entry from ${formatLongDate(metric.recorded_at)}`} onClick={() => setDeleting(metric)}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </div>
      </div>
      {deleting && (
        <ConfirmSheet
          title="Delete this entry?"
          confirmLabel="Delete entry"
          danger
          onConfirm={async () => {
            const { error: failure } = await createClient().from("body_metrics").delete().eq("id", deleting.id);
            if (failure) throw failure;
            await mutate();
          }}
          onClose={() => setDeleting(null)}
        >
          {weight(deleting.weight)} on {formatLongDate(deleting.recorded_at)} will be deleted. This can&apos;t be undone.
        </ConfirmSheet>
      )}
    </>
  );
}

function LogForm({ onSaved }: { onSaved: () => Promise<unknown> }) {
  const user = useUser();
  const { unit } = user;
  const toast = useToast();
  const now = useNow(60_000);
  const today = now ? dayKey(new Date(now)) : "";
  const [weight, setWeight] = useState<number | null>(null);
  const [fat, setFat] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null); // null = today
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const kg = weight === null ? 0 : toKg(weight, unit);
    if (kg < 20 || kg > 500) return toast.error("Enter a realistic bodyweight.");
    if (fat !== null && (fat < 1 || fat > 75)) return toast.error("Body fat must be between 1% and 75%.");
    setBusy(true);
    try {
      const { error } = await createClient()
        .from("body_metrics")
        .insert({
          id: newId(),
          user_id: user.id,
          weight: kg,
          body_fat_pct: fat === null ? null : Math.round(fat * 10) / 10,
          // Midday keeps a backdated entry on the right day in nearby time zones.
          recorded_at: (date && date !== today ? new Date(`${date}T12:00`) : new Date()).toISOString(),
        });
      if (error) throw error;
      await onSaved();
      setWeight(null);
      setFat(null);
      setDate(null);
      toast.success("Measurement saved");
    } catch (cause) {
      toast.error(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardTitle>Log measurement</CardTitle>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={`Weight (${unit})`}>{(id) => <NumberInput id={id} required maxLength={6} value={weight} onValue={setWeight} />}</Field>
        <Field label="Body fat % (optional)">{(id) => <NumberInput id={id} maxLength={4} value={fat} onValue={setFat} />}</Field>
        <Field label="Date">{(id) => <Input id={id} type="date" required max={today} value={date ?? today} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Button type="submit" variant="primary" loading={busy}>
          Save measurement
        </Button>
      </form>
    </Card>
  );
}
