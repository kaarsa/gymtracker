"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatLongDate, formatShortDate } from "@/lib/dates";
import { AXIS, CURSOR_LINE, dateTicks, GRID, niceTicks, TooltipBox } from "./chart-kit";

type TrendChartProps = { points: { time: number; value: number }[]; color: string; label: string; format: (value: number) => string };

/** One measure over time. Weight and body fat each get their own chart: they share no scale. */
export function TrendChart({ points, color, label, format }: TrendChartProps) {
  const values = points.map((p) => p.value);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid {...GRID} />
          <XAxis
            {...AXIS}
            dataKey="time"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            ticks={dateTicks(points.map((p) => p.time))}
            tickFormatter={(time: number) => formatShortDate(new Date(time))}
            minTickGap={24}
          />
          <YAxis {...AXIS} width={40} ticks={yTicks} domain={[yTicks[0], yTicks.at(-1)!]} />
          <Tooltip
            cursor={CURSOR_LINE}
            content={({ active, payload }) => {
              const point: TrendChartProps["points"][number] | undefined = payload?.[0]?.payload;
              if (!active || !point) return null;
              return <TooltipBox title={formatLongDate(new Date(point.time))} rows={[{ label, value: format(point.value), color }]} />;
            }}
          />
          <Line isAnimationActive={false} type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 4, fill: color, stroke: "#18181b", strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
