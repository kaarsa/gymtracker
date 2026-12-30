"use client";

import { Calculator, Dumbbell, Ellipsis, History, LayoutDashboard, Scale, Settings, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useActiveWorkout } from "./providers/active-workout";
import { RestTimerAlerts, RestTimerBar } from "./rest-timer-bar";
import { Sheet } from "./ui/sheet";

const DASHBOARD = { href: "/", label: "Dashboard", icon: LayoutDashboard };
const WORKOUT = { href: "/workout", label: "Workout", icon: Dumbbell };
const HISTORY = { href: "/history", label: "History", icon: History };
const RECORDS = { href: "/records", label: "Records", icon: Trophy };
const BODY = { href: "/body", label: "Body", icon: Scale };
const TOOLS = { href: "/tools", label: "Calculators", icon: Calculator };
const SETTINGS = { href: "/settings", label: "Settings", icon: Settings };

const ALL = [DASHBOARD, WORKOUT, HISTORY, RECORDS, BODY, TOOLS, SETTINGS];
const MORE = [BODY, TOOLS, SETTINGS];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = useActiveWorkout().session !== null;

  useEffect(() => {
    // Stores these pages for offline use, so a refresh with no signal still opens the workout.
    navigator.serviceWorker?.ready
      .then((registration) => registration.active?.postMessage({ type: "warm", paths: ["/", "/workout"] }))
      .catch(() => undefined);
  }, []);

  const tab = "flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted aria-[current=page]:text-emerald-400";

  return (
    <div className="lg:flex">
      <RestTimerAlerts />
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line p-4 lg:flex">
        <p className="mb-6 flex items-center gap-2.5 px-3 pt-2 text-lg font-bold tracking-tight">
          <Dumbbell className="size-6 text-emerald-400" aria-hidden /> Gym Tracker
        </p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {ALL.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="flex h-11 items-center gap-3 rounded-xl px-3 font-medium text-muted transition-colors hover:bg-card hover:text-white aria-[current=page]:bg-raised aria-[current=page]:text-emerald-400"
            >
              <Icon className="size-5" aria-hidden />
              {label}
              {href === "/workout" && active && <LiveBadge />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <RestTimerBar />
        </div>
      </aside>

      <main className="mx-auto w-full max-w-6xl min-w-0 px-3 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(11rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        <div className="px-3 pb-2">
          <RestTimerBar />
        </div>
        <nav aria-label="Main" className="flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">
          {[DASHBOARD, HISTORY].map((item) => (
            <Tab key={item.href} {...item} className={tab} current={pathname === item.href} />
          ))}
          <Link href="/workout" aria-current={pathname === "/workout" ? "page" : undefined} className={tab}>
            <span className="relative grid h-9 w-14 place-items-center rounded-full bg-emerald-500 text-emerald-950">
              <Dumbbell className="size-5" aria-hidden />
              {active && <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-card bg-blue-500" />}
            </span>
            {active ? "Resume" : "Workout"}
          </Link>
          <Tab {...RECORDS} className={tab} current={pathname === RECORDS.href} />
          <button
            type="button"
            className={tab}
            aria-current={MORE.some((item) => item.href === pathname) ? "page" : undefined}
            onClick={() => setMoreOpen(true)}
          >
            <Ellipsis className="size-5" aria-hidden />
            More
          </button>
        </nav>
      </div>

      {moreOpen && (
        <Sheet title="More" onClose={() => setMoreOpen(false)}>
          <nav aria-label="More pages" className="flex flex-col gap-2 pb-[env(safe-area-inset-bottom)]">
            {MORE.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                className="flex h-14 items-center gap-3 rounded-xl bg-raised px-4 font-medium"
              >
                <Icon className="size-5 text-emerald-400" aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
        </Sheet>
      )}
    </div>
  );
}

function Tab({ href, label, icon: Icon, className, current }: (typeof ALL)[number] & { className: string; current: boolean }) {
  return (
    <Link href={href} aria-current={current ? "page" : undefined} className={className}>
      <Icon className="size-5" aria-hidden />
      {label}
    </Link>
  );
}

function LiveBadge() {
  return <span className="ml-auto rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-300">Live</span>;
}
