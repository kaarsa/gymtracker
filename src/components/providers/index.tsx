"use client";

import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import type { SessionUser } from "@/lib/supabase/server";
import { ActiveWorkoutProvider } from "./active-workout";
import { ToastProvider } from "./toast";
import { UserProvider } from "./user";

export function Providers({ user, children }: { user: SessionUser; children: ReactNode }) {
  return (
    // Refetching on focus is what makes a set logged on the phone appear on the desktop.
    <SWRConfig value={{ revalidateOnFocus: true, focusThrottleInterval: 10_000, errorRetryCount: 3 }}>
      <UserProvider user={user}>
        <ToastProvider>
          <ActiveWorkoutProvider userId={user.id}>{children}</ActiveWorkoutProvider>
        </ToastProvider>
      </UserProvider>
    </SWRConfig>
  );
}
