"use client";

import type { ReactNode } from "react";

/** Validated on the card surface for contrast and colour-blind separation. */
export const SERIES = { primary: "#10b981", secondary: "#3b82f6" };

export const AXIS = { stroke: "#a1a1aa", fontSize: 12, tickLine: false, axisLine: false } as const;
export const GRID = { stroke: "#2e2e33", vertical: false } as const;
export const CURSOR_LINE = { stroke: "#71717a", strokeWidth: 1 } as const;

/** Evenly spaced round ticks that cover the range, for a Y axis. */
export function niceTicks(min: number, max: number): number[] {
  const rough = Math.max(max - min, 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!);
  const first = Math.max(0, Math.floor(min / step));
  const last = Math.max(first + 1, Math.ceil(max / step));
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** Up to five ticks, always on days that have data. */
export function dateTicks(times: number[]): number[] {
  if (times.length <= 5) return times;
  return Array.from({ length: 5 }, (_, i) => times[Math.round((i * (times.length - 1)) / 4)]);
}

export function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-xl border border-line bg-raised px-3 py-2 text-sm shadow-xl">
      <p className="mb-1 text-muted">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2">
          {row.color && <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: row.color }} />}
          <strong className="tabular-nums">{row.value}</strong>
          <span className="text-muted">{row.label}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-4 text-sm text-zinc-300">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** The same numbers as text, for screen readers and anyone who prefers a table. */
export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex min-h-10 items-center text-muted hover:text-white">View as table</summary>
      <div className="mt-1 max-h-60 overflow-auto rounded-xl border border-line">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-raised">
            <tr>
              {head.map((cell) => (
                <th key={cell} scope="col" className="px-3 py-2 font-medium">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-line">
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-2 text-zinc-300">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
