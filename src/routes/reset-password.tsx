import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GardenDoor } from "@/components/GardenDoor";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "New password for Rubric Garden" },
      { name: "description", content: "Set a new password for Rubric Garden." },
      { property: "og:title", content: "New password for Rubric Garden" },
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
    <GardenDoor title="Set a new password">
      {ready === null && <p className="say">Checking your link…</p>}
      {ready === false && (
        <p className="say">
          This link no longer works. <Link to="/auth">Ask for a new one</Link>
        </p>
      )}
      {ready && (
        <form onSubmit={submit}>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="say bad">
              {error}
            </p>
          )}
          <button type="submit" className="main" disabled={busy}>
            Save new password
          </button>
        </form>
      )}
    </GardenDoor>
  );
}
