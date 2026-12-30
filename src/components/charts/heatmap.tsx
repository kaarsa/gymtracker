"use client";

import { useEffect, useRef, useState } from "react";
import { formatLongDate } from "@/lib/dates";
import type { HeatmapDay } from "@/lib/stats";
import type { Unit } from "@/lib/types";
import { formatVolume } from "@/lib/units";

// One hue, dark to bright: more volume is brighter.
const LEVELS = ["#27272a", "#064e3b", "#047857", "#10b981", "#6ee7b7"];
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

function describe(day: HeatmapDay, unit: Unit) {
  const date = formatLongDate(day.date);
  if (day.workouts === 0) return `${date}: rest day`;
  return `${date}: ${day.workouts} ${day.workouts === 1 ? "workout" : "workouts"}, ${formatVolume(day.volume, unit)}`;
}

export function Heatmap({ weeks, unit }: { weeks: HeatmapDay[][]; unit: Unit }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<HeatmapDay | null>(null);
  const active = weeks.flat().filter((day) => day.workouts > 0).length;

  useEffect(() => {
    // On phones the grid scrolls sideways: start at today.
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, []);

  return (
    <>
      <div ref={scroller} className="overflow-x-auto pb-2">
        <div className="flex w-max gap-1 lg:w-full lg:justify-between" onMouseLeave={() => setFocused(null)}>
          {weeks.map((week, i) => {
            const month = MONTH.format(week[0].date);
            const showMonth = i === 0 ? weeks[1] && MONTH.format(weeks[1][0].date) === month : MONTH.format(weeks[i - 1][0].date) !== month;
            return (
              <div key={week[0].date.getTime()} className="flex w-4 flex-col gap-1 lg:w-5">
                <span className="h-4 text-xs whitespace-nowrap text-muted">{showMonth ? month : ""}</span>
                {week.map((day) => (
                  <button
                    key={day.date.getTime()}
                    type="button"
                    tabIndex={day.workouts > 0 ? 0 : -1}
                    aria-label={describe(day, unit)}
                    onMouseEnter={() => setFocused(day)}
                    onFocus={() => setFocused(day)}
                    onClick={() => setFocused(day)}
                    className="size-4 rounded-sm hover:ring-2 hover:ring-white/70 lg:size-5"
                    style={{ background: LEVELS[day.level] }}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p>{focused ? describe(focused, unit) : `${active} active ${active === 1 ? "day" : "days"} in the last 6 months`}</p>
        <p className="flex items-center gap-1" aria-hidden>
          Less
          {LEVELS.map((color) => (
            <span key={color} className="size-3 rounded-sm" style={{ background: color }} />
          ))}
          More
        </p>
      </div>
    </>
  );
}
