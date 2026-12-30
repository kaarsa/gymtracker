"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { parseDecimal } from "@/lib/units";

// 16px text stops iOS from zooming the page when a field is focused.
export const inputClass =
  "h-12 w-full min-w-0 rounded-xl border border-line bg-bg px-3 text-base text-zinc-50 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none";

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-zinc-300">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${inputClass} ${className}`} {...props} />;
}

type NumberInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number | null;
  onValue: (value: number | null) => void;
  integer?: boolean;
};

/** Numeric field with the phone's number pad. Accepts both "82.5" and "82,5". */
export function NumberInput({ value, onValue, integer, className = "", onBlur, onFocus, ...props }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      autoComplete="off"
      className={`${inputClass} tabular-nums ${className}`}
      value={draft ?? value ?? ""}
      onFocus={(event) => {
        event.currentTarget.select();
        onFocus?.(event);
      }}
      onChange={(event) => {
        const text = event.target.value;
        if (!(integer ? /^\d*$/ : /^\d*[.,]?\d*$/).test(text)) return;
        setDraft(text);
        onValue(parseDecimal(text));
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
      {...props}
    />
  );
}

type SegmentedProps<T extends string | number> = {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-bg p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-10 min-w-14 rounded-lg px-3 text-sm font-semibold text-muted transition-colors hover:text-white aria-pressed:bg-raised aria-pressed:text-emerald-400"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
