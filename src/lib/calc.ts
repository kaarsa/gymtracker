import type { Unit } from "./types";

/** Epley estimated one-rep max: weight * (1 + reps / 30). */
export function estimateOneRepMax(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

/** The weight expected for a rep count, given a one-rep max. */
export function weightForReps(oneRepMax: number, reps: number): number {
  return oneRepMax / (1 + reps / 30);
}

export const PLATES: Record<Unit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lbs: [45, 35, 25, 10, 5, 2.5],
};

export const BARS: Record<Unit, number[]> = {
  kg: [20, 15, 10, 7.5],
  lbs: [45, 35, 25, 15],
};

export type PlateLoad = {
  /** Plates on one side, heaviest (innermost) first. */
  perSide: number[];
  /** The closest loadable weight at or below the target. */
  loaded: number;
  /** Target minus loaded. Zero when the target is exact. */
  shortfall: number;
};

export function loadPlates(target: number, bar: number, plates: number[]): PlateLoad {
  const perSide: number[] = [];
  // Work in hundredths so 1.25 kg plates stay exact.
  let remaining = Math.max(0, Math.round((target - bar) * 100));
  for (const plate of [...plates].sort((a, b) => b - a)) {
    const pair = Math.round(plate * 200);
    while (remaining >= pair) {
      perSide.push(plate);
      remaining -= pair;
    }
  }
  const loaded = bar + perSide.reduce((sum, plate) => sum + plate * 2, 0);
  return { perSide, loaded, shortfall: Math.max(0, Math.round((target - loaded) * 100) / 100) };
}
