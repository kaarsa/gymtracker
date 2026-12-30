"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatShortDate } from "@/lib/dates";
import type { weeklyVolume } from "@/lib/stats";
import type { Unit } from "@/lib/types";
import { formatCompact, formatVolume, fromKg } from "@/lib/units";
import { AXIS, DataTable, GRID, niceTicks, SERIES, TooltipBox } from "./chart-kit";

export function VolumeChart({ weeks, unit }: { weeks: ReturnType<typeof weeklyVolume>; unit: Unit }) {
  const data = weeks.map((w) => ({ ...w, label: formatShortDate(w.week), value: fromKg(w.volume, unit) }));
  const yTicks = niceTicks(0, Math.max(...data.map((w) => w.value)));
  return (
    <>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid {...GRID} />
            <XAxis {...AXIS} dataKey="label" minTickGap={8} />
            <YAxis {...AXIS} width={40} ticks={yTicks} domain={[0, yTicks.at(-1)!]} tickFormatter={formatCompact} />
            <Tooltip
              cursor={{ fill: "#ffffff0d" }}
              content={({ active, payload }) => {
                const week: (typeof data)[number] | undefined = payload?.[0]?.payload;
                if (!active || !week) return null;
                return (
                  <TooltipBox
                    title={`Week of ${week.label}`}
                    rows={[
                      { label: "lifted", value: formatVolume(week.volume, unit) },
                      { label: week.workouts === 1 ? "workout" : "workouts", value: String(week.workouts) },
                    ]}
                  />
                );
              }}
            />
            <Bar isAnimationActive={false} dataKey="value" fill={SERIES.primary} radius={[4, 4, 0, 0]} maxBarSize={36} activeBar={{ fill: "#34d399" }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable head={["Week of", "Volume", "Workouts"]} rows={data.map((w) => [w.label, formatVolume(w.volume, unit), w.workouts])} />
    </>
  );
}
