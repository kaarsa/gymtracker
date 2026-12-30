import { createLocalStore } from "./hooks";

export const REST_OPTIONS = [60, 90, 120] as const;

export const restSeconds = createLocalStore<number>("gym:rest-seconds", 90);
/** Stored as an end time, so the countdown stays correct across refreshes and sleep. */
export const restTimer = createLocalStore<{ endsAt: number; total: number } | null>("gym:rest-timer", null);

export function startRest(seconds = restSeconds.get()) {
  restTimer.set({ endsAt: Date.now() + seconds * 1000, total: seconds });
}

export function stopRest() {
  restTimer.set(null);
}

export function adjustRest(seconds: number) {
  const timer = restTimer.get();
  if (!timer) return;
  const remaining = Math.max(0, timer.endsAt - Date.now()) + seconds * 1000;
  if (remaining <= 0) stopRest();
  else restTimer.set({ endsAt: Date.now() + remaining, total: Math.max(timer.total, Math.ceil(remaining / 1000)) });
}
