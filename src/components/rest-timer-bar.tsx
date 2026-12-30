"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { notifyRestOver, playRestOver } from "@/lib/alerts";
import { formatClock } from "@/lib/dates";
import { useLocalStore, useNow } from "@/lib/hooks";
import { adjustRest, restTimer, stopRest } from "@/lib/rest-timer";
import { Button } from "./ui/button";

const LINGER_MS = 8000; // how long "Rest over" stays on screen

export function RestTimerBar() {
  const timer = useLocalStore(restTimer);
  return timer && <Countdown endsAt={timer.endsAt} total={timer.total} />;
}

/** Fires the sound, vibration and notification. Mount exactly once; the bar itself may render twice. */
export function RestTimerAlerts() {
  const endsAt = useLocalStore(restTimer)?.endsAt;

  useEffect(() => {
    if (!endsAt) return;
    const alert = setTimeout(
      () => {
        // Skip the sound if the phone was asleep and the rest ended long ago.
        if (Date.now() - endsAt > 5000) return;
        playRestOver();
        void notifyRestOver();
      },
      Math.max(0, endsAt - Date.now()),
    );
    const dismiss = setTimeout(stopRest, Math.max(0, endsAt + LINGER_MS - Date.now()));
    return () => {
      clearTimeout(alert);
      clearTimeout(dismiss);
    };
  }, [endsAt]);

  return null;
}

function Countdown({ endsAt, total }: { endsAt: number; total: number }) {
  const now = useNow(250);
  // `now` moves in 250 ms steps, so cap the first tick at the full rest time.
  const remaining = Math.min(total, Math.ceil((endsAt - now) / 1000));
  const over = remaining <= 0;

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className={`relative overflow-hidden rounded-2xl border shadow-xl ${over ? "animate-pulse border-emerald-400 bg-emerald-500 text-emerald-950" : "border-line bg-raised"}`}
    >
      <div className="flex items-center gap-2 py-2 pr-2 pl-4">
        <div className="min-w-0 flex-1" aria-live={over ? "assertive" : "off"}>
          <p className={`text-xs font-medium ${over ? "" : "text-muted"}`}>{over ? "Rest over" : "Rest"}</p>
          <p className="text-2xl leading-7 font-bold tabular-nums">{over ? "Go!" : formatClock(remaining)}</p>
        </div>
        {!over && (
          <>
            <Button className="bg-zinc-700 px-3" onClick={() => adjustRest(-15)} aria-label="Subtract 15 seconds">
              −15s
            </Button>
            <Button className="bg-zinc-700 px-3" onClick={() => adjustRest(15)} aria-label="Add 15 seconds">
              +15s
            </Button>
          </>
        )}
        <Button variant="ghost" size="icon" className={over ? "text-emerald-950" : ""} onClick={stopRest} aria-label="Dismiss rest timer">
          <X className="size-5" aria-hidden />
        </Button>
      </div>
      {!over && (
        <div className="h-1 bg-zinc-700">
          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (remaining / total) * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
