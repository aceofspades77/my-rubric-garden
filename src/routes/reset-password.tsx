import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { BrandMark } from "@/components/garden/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "New password · Rubric Garden" },
      { name: "description", content: "Set a new password for Rubric Garden." },
      { property: "og:title", content: "New password · Rubric Garden" },
      { property: "og:description", content: "Set a new password for Rubric Garden." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The link in the email signs the person in for this one step.
  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    let done = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!done && data.session) setReady(true);
      else if (!done && !fromLink) setReady(false);
    });
    const timer = setTimeout(() => {
      void supabase.auth.getSession().then(({ data }) => {
        if (!done) setReady(Boolean(data.session));
      });
    }, 2500);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(err.message);
    else await navigate({ to: "/garden" });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10 shrink-0" />
          <p className="font-display text-xl">Rubric Garden</p>
        </div>
        <h1 className="mt-6 font-display text-2xl">Set a new password</h1>
        {ready === null && <p className="mt-4 text-sm text-muted-foreground">Checking your link…</p>}
        {ready === false && (
          <p className="mt-4 text-sm">
            This link is no longer good. <Link to="/auth" className="text-primary underline">Ask for a new one</Link>.
          </p>
        )}
        {ready && (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={200}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              Save new password
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
