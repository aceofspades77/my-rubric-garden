import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { connectAfterSignIn } from "@/lib/account-link";
import { createGardenHost } from "@/lib/garden-host";

const about = "Load a prompt, draft criteria sentence by sentence, and keep your rubric.";

export const Route = createFileRoute("/_authenticated/garden")({
  head: () => ({
    meta: [
      { title: "Rubric Garden" },
      { name: "description", content: about },
      { property: "og:title", content: "Rubric Garden" },
      { property: "og:description", content: about },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // after signing in with Google, the site asks once whether it may work with the person's files
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (await connectAfterSignIn(data.session?.user.email)) await new Promise(() => undefined);
  },
  component: Garden,
  errorComponent: NotOpened,
  notFoundComponent: () => <div className="garden-note">Nothing here.</div>,
});

/** The garden is the page in public/rg, exactly as it is on claude.ai. This frame gives it the owner's account. */
function Garden() {
  const { userId } = Route.useRouteContext();
  // set before the frame exists: the page looks for it in its first line
  const [src] = useState(() => {
    window.__garden = createGardenHost(userId);
    return `/rg/index.html${window.location.hash}`;
  });
  return (
    <iframe
      className="garden-frame"
      title="Rubric Garden"
      src={src}
      allow="clipboard-read; clipboard-write; fullscreen"
    />
  );
}

function NotOpened({ error, reset }: ErrorComponentProps) {
  return (
    <div className="garden-note">
      <h1>Rubric Garden did not open</h1>
      <p>{error instanceof Error ? error.message : "Something went wrong."}</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
