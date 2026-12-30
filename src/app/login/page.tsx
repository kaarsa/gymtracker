import type { Metadata } from "next";
import { Dumbbell } from "lucide-react";
import { Suspense } from "react";
import { LinkError, LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <div>
        <Dumbbell className="mb-4 size-10 text-emerald-400" aria-hidden />
        <h1 className="text-3xl font-bold tracking-tight">Gym Tracker</h1>
        <p className="mt-1 text-muted">Log every set. See it add up.</p>
      </div>
      {isSupabaseConfigured ? (
        <>
          <Suspense>
            <LinkError />
          </Suspense>
          <LoginForm />
        </>
      ) : (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <p className="font-semibold">Supabase isn&apos;t connected yet</p>
          <p className="mt-1">
            Copy <code>.env.example</code> to <code>.env.local</code>, add your project URL and publishable key, then restart the
            server.
          </p>
        </div>
      )}
    </main>
  );
}
