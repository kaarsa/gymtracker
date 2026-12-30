"use client";

import { Bell, Download, LogOut } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import useSWR from "swr";
import { clearActiveMirror } from "@/lib/active-workout-store";
import { playRestOver, unlockAudio } from "@/lib/alerts";
import { removeDemoHistory, seedDemoHistory } from "@/lib/demo";
import { exportCsv, exportJson } from "@/lib/export";
import { useLocalStore } from "@/lib/hooks";
import { useExercises, useInvalidateAll } from "@/lib/queries";
import { REST_OPTIONS, restSeconds, stopRest } from "@/lib/rest-timer";
import { createClient } from "@/lib/supabase/client";
import { useActiveWorkout } from "../providers/active-workout";
import { useToast } from "../providers/toast";
import { useUser } from "../providers/user";
import { Button } from "../ui/button";
import { Field, Input, Segmented } from "../ui/fields";
import { Card, CardTitle, PageHeader } from "../ui/layout";
import { ConfirmSheet } from "../ui/sheet";

export function SettingsView() {
  const user = useUser();
  const toast = useToast();
  const { sync } = useActiveWorkout();
  const rest = useLocalStore(restSeconds);
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    const { error } = await createClient().auth.signOut({ scope: "local" });
    if (error) throw error;
    // Leave nothing personal behind on a shared device.
    clearActiveMirror(user.id);
    stopRest();
    if ("caches" in window) await caches.delete("pages-v1");
    // A full page load also clears everything cached in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <>
      <PageHeader title="Settings" description={user.email} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Preferences</CardTitle>
          <Row label="Weight unit" hint="Synced to all your devices">
            <Segmented
              label="Weight unit"
              value={user.unit}
              onChange={(unit) => user.setUnit(unit).catch(toast.error)}
              options={[
                { value: "kg", label: "kg" },
                { value: "lbs", label: "lbs" },
              ]}
            />
          </Row>
          <Row label="Rest timer" hint="Starts when you tick a set">
            <Segmented label="Rest timer" value={rest} onChange={restSeconds.set} options={REST_OPTIONS.map((s) => ({ value: s, label: `${s}s` }))} />
          </Row>
          <RestAlerts />
        </Card>
        <DemoCard />
        <ExportCard />
        <PasswordCard />
        <Card>
          <CardTitle hint={user.email}>Account</CardTitle>
          <Button variant="danger" className="w-full" onClick={() => setSigningOut(true)}>
            <LogOut className="size-5" aria-hidden /> Sign out
          </Button>
        </Card>
      </div>
      {signingOut && (
        <ConfirmSheet title="Sign out?" confirmLabel="Sign out" onConfirm={signOut} onClose={() => setSigningOut(false)}>
          {sync === "saved" ? "Your data stays safe in your account." : "Some sets haven't synced yet and will be lost if you sign out now. Reconnect first to keep them."}
        </ConfirmSheet>
      )}
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
      <div>
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function RestAlerts() {
  const toast = useToast();

  async function enable() {
    unlockAudio();
    if (!("Notification" in window)) {
      playRestOver();
      toast.success("Sound works. To get notifications on iPhone, add the app to your home screen first.");
      return;
    }
    const permission = await Notification.requestPermission();
    playRestOver();
    if (permission === "granted") toast.success("Alerts are on");
    else toast.error("Notifications are blocked. The sound still works while the app is open.");
  }

  return (
    <Row label="Rest alerts" hint="Sound, vibration and a notification">
      <Button size="sm" onClick={enable}>
        <Bell className="size-4" aria-hidden /> Enable and test
      </Button>
    </Row>
  );
}

function DemoCard() {
  const user = useUser();
  const toast = useToast();
  const exercises = useExercises();
  const invalidateAll = useInvalidateAll();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const loaded = useSWR("demo-loaded", async () => {
    const { data, error } = await createClient().from("workouts").select("id").eq("is_demo", true).limit(1);
    if (error) throw error;
    return data.length > 0;
  });

  async function seed() {
    if (!exercises.data) return;
    setBusy(true);
    try {
      await seedDemoHistory(createClient(), user.id, exercises.data);
      await invalidateAll();
      toast.success("Four weeks of workouts added");
    } catch (cause) {
      toast.error(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardTitle>Demo history</CardTitle>
      <p className="mb-4 text-sm text-muted">
        Adds four weeks of sample workouts and body metrics so you can see the charts in action. Remove it at any time; your own workouts are
        never touched.
      </p>
      {loaded.data ? (
        <Button className="w-full" onClick={() => setRemoving(true)}>
          Remove demo history
        </Button>
      ) : (
        <Button className="w-full" loading={busy} disabled={!exercises.data || loaded.data === undefined} onClick={seed}>
          Seed demo history
        </Button>
      )}
      {removing && (
        <ConfirmSheet
          title="Remove demo history?"
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await removeDemoHistory(createClient());
            await invalidateAll();
          }}
          onClose={() => setRemoving(false)}
        >
          Only the sample workouts and measurements are deleted.
        </ConfirmSheet>
      )}
    </Card>
  );
}

function ExportCard() {
  const toast = useToast();
  const [busy, setBusy] = useState<"json" | "csv" | null>(null);

  async function run(kind: "json" | "csv") {
    setBusy(kind);
    try {
      await (kind === "json" ? exportJson : exportCsv)(createClient());
    } catch (cause) {
      toast.error(cause);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardTitle>Export data</CardTitle>
      <p className="mb-4 text-sm text-muted">CSV has one row per set, for spreadsheets. JSON has everything. Weights are exported in kg.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button loading={busy === "csv"} disabled={busy !== null} onClick={() => run("csv")}>
          <Download className="size-5" aria-hidden /> CSV
        </Button>
        <Button loading={busy === "json"} disabled={busy !== null} onClick={() => run("json")}>
          <Download className="size-5" aria-hidden /> JSON
        </Button>
      </div>
    </Card>
  );
}

function PasswordCard() {
  const user = useUser();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      toast.success("Password updated");
    } catch (cause) {
      toast.error(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardTitle>Change password</CardTitle>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
        <Field label="New password" hint="At least 8 characters.">
          {(id) => <Input id={id} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Button type="submit" loading={busy}>
          Update password
        </Button>
      </form>
    </Card>
  );
}
