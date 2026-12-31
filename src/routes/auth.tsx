import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { GardenDoor } from "@/components/GardenDoor";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { isOwner } from "@/lib/access";
import { forgetSignIn, markSignIn } from "@/lib/account-link";

const REFUSED = "This garden is private. That address is not allowed in.";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { refused?: string } =>
    s["refused"] === "1" || s["refused"] === 1 ? { refused: "1" } : {},
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user && (await isOwner().catch(() => false))) throw redirect({ to: "/garden" });
  },
  head: () => ({
    meta: [
      { title: "Sign in to Rubric Garden" },
      { name: "description", content: "Rubric Garden is a private workspace." },
      { property: "og:title", content: "Sign in to Rubric Garden" },
      { property: "og:description", content: "Rubric Garden is a private workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "in" | "up" | "forgot";
const TITLES: Record<Mode, string> = {
  in: "Sign in",
  up: "Create your account",
  forgot: "Set a new password",
};

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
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

  function change(to: Mode) {
    setMode(to);
    setError(null);
    setNote(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    forgetSignIn();
    setError(null);
    setNote(null);
    setBusy(true);
    const address = email.trim();
    try {
      if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) setError("The email could not be sent. Try again in a moment.");
        else setNote("If this address has an account, a link to set a new password is on its way.");
      } else if (mode === "up") {
        const { data, error: err } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        // the database turns every other address away, and the sign-in service only says that saving failed
        if (err) setError(/database error/i.test(err.message) ? REFUSED : err.message);
        else if (!data.session)
          setNote("Check your email and press the link to confirm. Then sign in here.");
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
    if (provider === "google") markSignIn();
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      forgetSignIn();
      setError(REFUSED);
    } else if (!result.redirected) await navigate({ to: "/garden" });
  }

  return (
    <GardenDoor title={TITLES[mode]}>
      <form onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode !== "forgot" && (
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === "up" ? "new-password" : "current-password"}
              required
              minLength={8}
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="say bad">
            {error}
          </p>
        )}
        {note && (
          <p role="status" className="say">
            {note}
          </p>
        )}
        <button type="submit" className="main" disabled={busy}>
          {mode === "up" ? "Create account" : mode === "forgot" ? "Email me a link" : "Sign in"}
        </button>
      </form>
      <div className="links">
        {mode === "in" ? (
          <>
            <button type="button" onClick={() => change("up")}>
              Create an account
            </button>
            <button type="button" onClick={() => change("forgot")}>
              Forgot password?
            </button>
          </>
        ) : (
          <button type="button" onClick={() => change("in")}>
            Back to sign in
          </button>
        )}
      </div>
      {mode !== "forgot" && (
        <div className="others">
          <button type="button" className="other google" onClick={() => void social("google")}>
            <GoogleLogo />
            Continue with Google
          </button>
          <button type="button" className="other lovable" onClick={() => void social("lovable")}>
            <LovableMark style={{ width: 18, height: 18 }} />
            Continue with Lovable
          </button>
        </div>
      )}
    </GardenDoor>
  );
}
