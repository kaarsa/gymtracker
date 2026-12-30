"use client";

import { Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { Button } from "./ui/button";
import { Field, Input, Segmented } from "./ui/fields";

type Mode = "sign-in" | "sign-up";

export function LinkError() {
  if (useSearchParams().get("error") !== "link") return null;
  return (
    <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">
      That link has expired or was opened in a different browser. Sign in with your password or request a new link here.
    </p>
  );
}

export function LoginForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState<"password" | "link" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function run(kind: "password" | "link", action: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(null);
    }
  }

  const emailRedirectTo = () => `${window.location.origin}/auth/callback`;

  // Read from the page, not React state: password managers can fill the form before React is ready.
  function readForm() {
    const fields = new FormData(form.current!);
    return { email: String(fields.get("email")).trim(), password: String(fields.get("password")) };
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { email, password } = readForm();
    void run("password", async () => {
      const { auth } = createClient();
      if (mode === "sign-in") {
        const { error: failure } = await auth.signInWithPassword({ email, password });
        if (failure) throw failure;
      } else {
        const { data, error: failure } = await auth.signUp({ email, password, options: { emailRedirectTo: emailRedirectTo() } });
        if (failure) throw failure;
        if (!data.session) {
          setSent(`If ${email} is new here, a confirmation link is on its way. Already have an account? Sign in instead.`);
          setBusy(null);
          return;
        }
      }
      // A full page load lets the server see the new session cookie.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    });
  }

  function sendLink() {
    const { email } = readForm();
    if (!email.includes("@")) {
      setError("Enter your email first.");
      return;
    }
    void run("link", async () => {
      const { error: failure } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: emailRedirectTo() } });
      if (failure) throw failure;
      setSent(`We sent a sign-in link to ${email}. Open it in this browser.`);
      setBusy(null);
    });
  }

  if (sent) {
    return (
      <div role="status" className="rounded-2xl border border-line bg-card p-5">
        <Mail className="mb-3 size-6 text-emerald-400" aria-hidden />
        <p className="font-semibold">Check your email</p>
        <p className="mt-1 text-sm text-muted">{sent}</p>
        <Button size="sm" className="mt-4" onClick={() => setSent(null)}>
          Back
        </Button>
      </div>
    );
  }

  return (
    // method="post" keeps the password out of the URL if the form is submitted before React is ready.
    <form ref={form} method="post" onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
      <Segmented
        label="Sign in or create an account"
        value={mode}
        onChange={(next) => {
          setMode(next);
          setError(null);
        }}
        options={[
          { value: "sign-in", label: "Sign in" },
          { value: "sign-up", label: "Create account" },
        ]}
      />
      <Field label="Email">
        {(id) => (
          <Input id={id} type="email" name="email" autoComplete="email" required />
        )}
      </Field>
      <Field label="Password" hint={mode === "sign-up" ? "At least 8 characters." : undefined}>
        {(id) => (
          <Input
            id={id}
            type="password"
            name="password"
            autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
            required
            minLength={mode === "sign-up" ? 8 : undefined}
          />
        )}
      </Field>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" loading={busy === "password"} disabled={busy !== null}>
        {mode === "sign-in" ? "Sign in" : "Create account"}
      </Button>
      <Button onClick={sendLink} loading={busy === "link"} disabled={busy !== null}>
        Email me a sign-in link
      </Button>
      <p className="text-sm text-muted">Forgot your password? Use the email link, then set a new one in Settings.</p>
    </form>
  );
}
