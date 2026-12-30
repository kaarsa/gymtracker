"use client";

import { useSyncExternalStore } from "react";

/** The current time, re-rendering every `ms`. Returns 0 during server rendering. */
export function useNow(ms: number): number {
  return useSyncExternalStore(
    (onTick) => {
      const id = setInterval(onTick, ms);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / ms) * ms,
    () => 0,
  );
}

export type LocalStore<T> = {
  get: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
  fallback: T;
};

/** A value kept in localStorage and shared between components and browser tabs. */
export function createLocalStore<T>(key: string, fallback: T): LocalStore<T> {
  const listeners = new Set<() => void>();
  let raw: string | null | undefined;
  let value = fallback;

  const get = () => {
    let next: string | null = null;
    try {
      next = localStorage.getItem(key);
    } catch {
      return value;
    }
    if (next !== raw) {
      raw = next;
      try {
        value = next === null ? fallback : (JSON.parse(next) as T);
      } catch {
        value = fallback;
      }
    }
    return value;
  };

  return {
    fallback,
    get,
    set(next) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        value = next;
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
  };
}

export function useLocalStore<T>(store: LocalStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, () => store.fallback);
}
