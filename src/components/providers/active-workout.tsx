"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ActiveWorkoutStore, type ActiveSnapshot } from "@/lib/active-workout-store";
import { createClient } from "@/lib/supabase/client";

const StoreContext = createContext<ActiveWorkoutStore | null>(null);
const SERVER_SNAPSHOT: ActiveSnapshot = { ready: false, session: null, sync: "saved" };

export function useActiveWorkoutStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useActiveWorkoutStore must be used inside ActiveWorkoutProvider");
  return store;
}

export function useActiveWorkout(): ActiveSnapshot {
  const store = useActiveWorkoutStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);
}

export function ActiveWorkoutProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [store] = useState(() => new ActiveWorkoutStore(createClient(), userId));
  useEffect(() => store.connect(), [store]);
  return <StoreContext value={store}>{children}</StoreContext>;
}
