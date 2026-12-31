import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { GardenDoor } from "@/components/GardenDoor";
import { supabase } from "@/integrations/supabase/client";
import { isOwner } from "@/lib/access";

const about = "Let an assistant read your Rubric Garden.";

type Ask = { client: string; site: string; scopes: string[]; email: string };
type State =
  | { at: "checking" }
  | { at: "signedOut" }
  | { at: "refused" }
  | { at: "failed"; message: string }
  | { at: "ask"; ask: Ask }
  | { at: "leaving" };

const SCOPES: Record<string, string> = {
  openid: "Know that it is you",
  email: "See your email address",
  profile: "See your basic profile",
};

function siteOf(uri: string): string {
  try {
    return new URL(uri).host || uri;
  } catch {
    return uri;
  }
}

export const Route = createFileRoute("/.lovable/oauth/consent")({
  // The sign-in lives in the browser, so this page is drawn there.
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { authorization_id?: string } =>
    typeof s["authorization_id"] === "string" && s["authorization_id"]
      ? { authorization_id: s["authorization_id"] }
      : {},
  head: () => ({
    meta: [
      { title: "Connect an assistant to Rubric Garden" },
      { name: "description", content: about },
      { property: "og:title", content: "Connect an assistant to Rubric Garden" },
      { property: "og:description", content: about },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Consent,
  errorComponent: Broken,
});

function Broken({ error }: ErrorComponentProps) {
  return (
    <GardenDoor title="This request did not open">
      <p role="alert" className="say bad">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
    </GardenDoor>
  );
}

/**
 * An assistant asks to be connected; the owner says yes or no here. A signed-out visitor signs in on the ordinary
 * sign-in page in a second tab, and this page goes on by itself, so the request is never lost on the way.
 */
function Consent() {
  const { authorization_id: id } = Route.useSearch();
  const [state, setState] = useState<State>({ at: "checking" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const look = useCallback(async () => {
    if (!id) return;
    try {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return setState({ at: "signedOut" });
      if (!(await isOwner())) return setState({ at: "refused" });
      const { data, error: err } = await supabase.auth.oauth.getAuthorizationDetails(id);
      if (err || !data)
        return setState({
          at: "failed",
          message:
            "This request has run out or was already answered. Start the connection again from your assistant.",
        });
      if (!("authorization_id" in data)) {
        setState({ at: "leaving" });
        window.location.href = data.redirect_url;
        return;
      }
      setState({
        at: "ask",
        ask: {
          client: data.client.name || "An assistant",
          site: siteOf(data.redirect_uri),
          scopes: (data.scope ?? "").split(/\s+/).filter(Boolean),
          email: data.user.email,
        },
      });
    } catch (e) {
      setState({
        at: "failed",
        message: e instanceof Error ? e.message : "The request could not be read. Try again.",
      });
    }
  }, [id]);

  useEffect(() => {
    void look();
    // signing in or out in another tab reaches this one too
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void look(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [look]);

  useEffect(() => {
    if (state.at !== "signedOut") return;
    const again = () => void look();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [state.at, look]);

  async function decide(yes: boolean) {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = yes
        ? await supabase.auth.oauth.approveAuthorization(id)
        : await supabase.auth.oauth.denyAuthorization(id);
      if (err || !data?.redirect_url) {
        setError(
          yes
            ? "The connection could not be approved. Try again."
            : "The connection could not be cancelled. Try again, or just close this page.",
        );
        setBusy(false);
        return;
      }
      setState({ at: "leaving" });
      window.location.href = data.redirect_url;
    } catch {
      setError("There is no connection to the app. Try again.");
      setBusy(false);
    }
  }

  async function other() {
    await supabase.auth.signOut({ scope: "local" });
    setState({ at: "signedOut" });
  }

  if (!id)
    return (
      <GardenDoor title="Nothing to approve">
        <p role="alert" className="say bad">
          This page opens from an assistant that asks to be connected. Start the connection there.
        </p>
      </GardenDoor>
    );

  if (state.at === "checking" || state.at === "leaving")
    return (
      <GardenDoor title="Connect an assistant">
        <p role="status" className="say">
          {state.at === "leaving" ? "Going back to your assistant…" : "One moment…"}
        </p>
      </GardenDoor>
    );

  if (state.at === "signedOut")
    return (
      <GardenDoor title="Sign in first">
        <p className="say">
          An assistant asks to be connected to Rubric Garden. Sign in, and this page goes on by
          itself.
        </p>
        <div className="links">
          <a href="/auth" target="_blank" rel="noopener">
            Sign in (opens in a new tab)
          </a>
          <button type="button" onClick={() => void look()}>
            I have signed in
          </button>
        </div>
      </GardenDoor>
    );

  if (state.at === "refused")
    return (
      <GardenDoor title="This garden is private">
        <p role="alert" className="say bad">
          That address is not allowed in, so nothing can be connected.
        </p>
        <div className="links">
          <button type="button" onClick={() => void other()}>
            Use another account
          </button>
        </div>
      </GardenDoor>
    );

  if (state.at === "failed")
    return (
      <GardenDoor title="This request did not open">
        <p role="alert" className="say bad">
          {state.message}
        </p>
        <div className="links">
          <button type="button" onClick={() => void look()}>
            Try again
          </button>
        </div>
      </GardenDoor>
    );

  const { ask } = state;
  const known = ask.scopes.filter((s) => SCOPES[s]);
  const unknown = ask.scopes.filter((s) => !SCOPES[s]);
  return (
    <GardenDoor title={`Connect ${ask.client} to Rubric Garden`}>
      <p className="say">
        Signed in as {ask.email}. {ask.client} ({ask.site}) will be able to read the documents saved
        in your garden, as you. It cannot save, change or delete anything.
      </p>
      {ask.scopes.length > 0 && (
        <ul className="say">
          {known.map((s) => (
            <li key={s}>{SCOPES[s]}</li>
          ))}
          {unknown.map((s) => (
            <li key={s}>Additional permission requested: {s}</li>
          ))}
        </ul>
      )}
      <p className="say">This does not go around the garden's own rules about who may see what.</p>
      {error && (
        <p role="alert" className="say bad">
          {error}
        </p>
      )}
      <form onSubmit={(e) => e.preventDefault()}>
        <button type="button" className="main" disabled={busy} onClick={() => void decide(true)}>
          Approve
        </button>
      </form>
      <div className="links">
        <button type="button" disabled={busy} onClick={() => void decide(false)}>
          Cancel connection
        </button>
        <button type="button" disabled={busy} onClick={() => void other()}>
          Use another account
        </button>
      </div>
    </GardenDoor>
  );
}
