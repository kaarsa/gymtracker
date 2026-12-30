import type { Unit } from "./types";

const KG_PER_LB = 0.45359237;

/** Stored kilograms to the user's unit. */
export function fromKg(kg: number, unit: Unit): number {
  return unit === "kg" ? kg : kg / KG_PER_LB;
}

/** A value in the user's unit to kilograms, at the database's 3-decimal precision. */
export function toKg(value: number, unit: Unit): number {
  return Math.round((unit === "kg" ? value : value * KG_PER_LB) * 1000) / 1000;
}

const NUMBER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Rounds away conversion noise: 61.235 kg reads back as exactly 135 lbs. */
export function roundWeight(value: number, unit: Unit): number {
  const factor = unit === "kg" ? 100 : 10;
  return Math.round(value * factor) / factor;
}

/** "82.5" for a stored weight, without the unit. */
export function weightText(kg: number, unit: Unit): string {
  return String(roundWeight(fromKg(kg, unit), unit));
}

/** "82.5 kg" */
export function formatWeight(kg: number, unit: Unit): string {
  return `${weightText(kg, unit)} ${unit}`;
}

/** "101.3 kg", for estimates where two decimals would be false precision. */
export function formatEstimate(kg: number, unit: Unit): string {
  return `${Math.round(fromKg(kg, unit) * 10) / 10} ${unit}`;
}

/** "12,480 kg" */
export function formatVolume(kg: number, unit: Unit): string {
  return `${NUMBER.format(fromKg(kg, unit))} ${unit}`;
}

export function formatCompact(value: number): string {
  return COMPACT.format(value);
}

/** Parses user input. Accepts a decimal comma, which many phone keypads produce. */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (!/^\d*\.?\d*$/.test(normalized) || !/\d/.test(normalized)) return null;
  return Number(normalized);
}
