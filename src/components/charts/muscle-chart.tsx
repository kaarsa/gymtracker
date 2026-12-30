"use client";

import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import type { setsPerMuscle } from "@/lib/stats";
import { SERIES, TooltipBox } from "./chart-kit";

export function MuscleChart({ muscles }: { muscles: ReturnType<typeof setsPerMuscle> }) {
  const total = muscles.reduce((sum, m) => sum + m.sets, 0);
  const share = (sets: number) => `${Math.round((sets / total) * 100)}%`;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={muscles} outerRadius="72%" accessibilityLayer>
            <PolarGrid stroke="#3f3f46" />
            <PolarAngleAxis dataKey="muscle" tick={{ fill: "#d4d4d8", fontSize: 12 }} />
            <PolarRadiusAxis tick={false} axisLine={false} domain={[0, "dataMax"]} />
            <Tooltip
              content={({ active, payload }) => {
                const muscle: (typeof muscles)[number] | undefined = payload?.[0]?.payload;
                if (!active || !muscle) return null;
                return <TooltipBox title={muscle.muscle} rows={[{ label: `sets · ${share(muscle.sets)}`, value: String(muscle.sets) }]} />;
              }}
            />
            <Radar isAnimationActive={false} dataKey="sets" stroke={SERIES.primary} strokeWidth={2} fill={SERIES.primary} fillOpacity={0.25} dot={{ r: 4, fill: SERIES.primary, fillOpacity: 1 }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <table className="w-full text-sm tabular-nums">
        <thead className="sr-only">
          <tr>
            <th scope="col">Muscle group</th>
            <th scope="col">Sets</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {[...muscles]
            .sort((a, b) => b.sets - a.sets)
            .map((m) => (
              <tr key={m.muscle} className="border-b border-line last:border-0">
                <th scope="row" className="py-2 text-left font-medium">
                  {m.muscle}
                </th>
                <td className="py-2 text-right text-zinc-300">{m.sets} sets</td>
                <td className="w-14 py-2 text-right text-muted">{share(m.sets)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
