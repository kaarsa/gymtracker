"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatLongDate, formatShortDate } from "@/lib/dates";
import type { ExerciseSession, Unit } from "@/lib/types";
import { formatEstimate, formatWeight, fromKg } from "@/lib/units";
import { AXIS, CURSOR_LINE, DataTable, dateTicks, GRID, Legend, niceTicks, SERIES, TooltipBox } from "./chart-kit";

export function StrengthChart({ sessions, unit }: { sessions: ExerciseSession[]; unit: Unit }) {
  const data = sessions.map((s) => ({
    time: new Date(s.started_at).getTime(),
    e1rm: fromKg(s.best_e1rm, unit),
    max: fromKg(s.max_weight, unit),
    session: s,
  }));
  const values = data.flatMap((d) => [d.e1rm, d.max]);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  const dot = (color: string) => ({ r: 4, fill: color, stroke: "#18181b", strokeWidth: 2 });

  return (
    <>
      <Legend
        items={[
          { label: "Estimated 1RM", color: SERIES.primary },
          { label: "Max weight", color: SERIES.secondary },
        ]}
      />
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid {...GRID} />
            <XAxis
              {...AXIS}
              dataKey="time"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(time: number) => formatShortDate(new Date(time))}
              ticks={dateTicks(data.map((d) => d.time))}
              minTickGap={24}
            />
            <YAxis {...AXIS} width={40} ticks={yTicks} domain={[yTicks[0], yTicks.at(-1)!]} />
            <Tooltip
              cursor={CURSOR_LINE}
              content={({ active, payload }) => {
                const session: ExerciseSession | undefined = payload?.[0]?.payload.session;
                if (!active || !session) return null;
                return (
                  <TooltipBox
                    title={formatLongDate(session.started_at)}
                    rows={[
                      { label: "est. 1RM", value: formatEstimate(session.best_e1rm, unit), color: SERIES.primary },
                      { label: "max weight", value: formatWeight(session.max_weight, unit), color: SERIES.secondary },
                    ]}
                  />
                );
              }}
            />
            <Line isAnimationActive={false} type="monotone" dataKey="e1rm" stroke={SERIES.primary} strokeWidth={2} dot={dot(SERIES.primary)} activeDot={{ r: 6 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="max" stroke={SERIES.secondary} strokeWidth={2} dot={dot(SERIES.secondary)} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable
        head={["Date", "Est. 1RM", "Max weight"]}
        rows={[...sessions].reverse().map((s) => [formatLongDate(s.started_at), formatEstimate(s.best_e1rm, unit), formatWeight(s.max_weight, unit)])}
      />
    </>
  );
}
