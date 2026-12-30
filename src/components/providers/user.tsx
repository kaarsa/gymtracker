"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import type { SessionUser } from "@/lib/supabase/server";
import type { Unit } from "@/lib/types";

type UserValue = SessionUser & { setUnit: (unit: Unit) => Promise<void> };

const UserContext = createContext<UserValue | null>(null);

export function useUser() {
  const value = useContext(UserContext);
  if (!value) throw new Error("useUser must be used inside UserProvider");
  return value;
}

export function useUnit(): Unit {
  return useUser().unit;
}

/**
 * The unit preference lives in the account's metadata, so it follows the user between devices.
 * The server passes the value from the session token; the fetch below picks up newer changes.
 */
export function UserProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  const { data: unit = user.unit, mutate } = useSWR<Unit>("unit", async () => {
    const { data, error } = await createClient().auth.getUser();
    if (error) throw error;
    return data.user.user_metadata.unit === "lbs" ? "lbs" : "kg";
  });

  const value = useMemo<UserValue>(
    () => ({
      ...user,
      unit,
      async setUnit(next) {
        const save = async () => {
          const supabase = createClient();
          const { error } = await supabase.auth.updateUser({ data: { unit: next } });
          if (error) throw error;
          await supabase.auth.refreshSession(); // puts the new value into the session token
          return next;
        };
        await mutate(save(), { optimisticData: next, rollbackOnError: true, revalidate: false });
      },
    }),
    [user, unit, mutate],
  );

  return <UserContext value={value}>{children}</UserContext>;
}
