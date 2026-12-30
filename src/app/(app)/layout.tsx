import { Dumbbell } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { getSessionUser } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Splash />}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}

async function SignedIn({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <Providers user={user}>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}

function Splash() {
  return (
    <div className="grid h-dvh place-items-center">
      <Dumbbell className="size-10 animate-pulse text-emerald-500" aria-label="Loading" />
    </div>
  );
}
