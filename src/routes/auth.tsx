import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useState, type FormEvent } from "react";

import { BrandMark } from "@/components/garden/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { isAllowedEmail } from "@/lib/access";

const REFUSED = "This app is private. That email address is not allowed.";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { refused?: string } =>
    s["refused"] === "1" || s["refused"] === 1 ? { refused: "1" } : {},
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user && isAllowedEmail(data.user.email)) throw redirect({ to: "/garden" });
  },
  head: () => ({
    meta: [
      { title: "Sign in · Rubric Garden" },
      { name: "description", content: "Sign in to Rubric Garden, a private rubric-writing workspace." },
      { property: "og:title", content: "Sign in · Rubric Garden" },
      { property: "og:description", content: "Sign in to Rubric Garden, a private rubric-writing workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "in" | "up" | "forgot";

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(search.refused ? REFUSED : null);
  const [note, setNote] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNote(null);
    const address = email.trim();
    if (!isAllowedEmail(address)) {
      setError(REFUSED);
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) setError("The reset email could not be sent. Try again in a moment.");
        else setNote("Check your email for a link to set a new password.");
      } else if (mode === "up") {
        const { data, error: err } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (err) setError(err.message);
        else if (!data.session) setNote("Check your email and press the link to confirm. Then sign in here.");
        else await navigate({ to: "/garden" });
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: address, password });
        if (err) {
          setError(
            /confirm/i.test(err.message)
              ? "Confirm your email first: press the link in the email you were sent."
              : "That email and password did not match. Try again.",
          );
        } else await navigate({ to: "/garden" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    setError(null);
    setNote(null);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setError("Sign-in was refused. This app is private: only the owner's address can sign in.");
      return;
    }
    if (result.redirected) return;
    await navigate({ to: "/garden" });
  }

  const title = mode === "up" ? "Create your account" : mode === "forgot" ? "Set a new password" : "Sign in";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10 shrink-0" />
          <div>
            <p className="font-display text-xl leading-tight">Rubric Garden</p>
            <p className="text-sm text-muted-foreground">A private workspace</p>
          </div>
        </div>
        <h1 className="mt-6 font-display text-2xl">{title}</h1>

        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                required
                minLength={8}
                maxLength={200}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          {note && (
            <p role="status" className="rounded-md border border-primary/30 bg-secondary px-3 py-2 text-sm">
              {note}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === "up" ? "Create account" : mode === "forgot" ? "Email me a reset link" : "Sign in"}
          </Button>
        </form>

        {mode !== "forgot" && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full justify-center gap-[10px] px-3 font-medium shadow-none"
                style={{ backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" }}
                onClick={() => void social("google")}
              >
                <GoogleLogo />
                Continue with Google
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full justify-center gap-[10px] px-3 font-medium shadow-none"
                onClick={() => void social("lovable")}
              >
                <LovableMark style={{ width: 18, height: 18 }} />
                Continue with Lovable
              </Button>
            </div>
          </>
        )}

        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === "in" ? (
            <>
              <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setMode("up")}>
                Create an account
              </button>
              <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setMode("forgot")}>
                Forgot password?
              </button>
            </>
          ) : (
            <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setMode("in")}>
              Back to sign in
            </button>
          )}
        </div>
        <p className="mt-5 text-xs text-muted-foreground">Only the owner's email address can sign up or sign in.</p>
      </div>
    </main>
  );
}
