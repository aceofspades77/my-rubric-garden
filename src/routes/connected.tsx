import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { GardenDoor } from "@/components/GardenDoor";
import { CHANNEL, takeGoogleAnswer, type Told } from "@/lib/google-link";

export const Route = createFileRoute("/connected")({
  ssr: false,
  head: () => ({ meta: [{ title: "Google and Rubric Garden" }] }),
  component: Connected,
});

// once for each visit: Google's code works a single time, and React may run an effect twice
let taking: Promise<Told> | null = null;
function take(): Promise<Told> {
  if (!taking) {
    const { hash } = window.location;
    window.history.replaceState(null, "", "/connected");
    taking = takeGoogleAnswer(hash).then((t) => {
      const line = new BroadcastChannel(CHANNEL);
      line.postMessage(t);
      line.close();
      return t;
    });
  }
  return taking;
}

/** The end of the small window that connects a Google account. */
function Connected() {
  const [told, setTold] = useState<Told | null>(null);
  useEffect(() => {
    let here = true;
    void take().then((t) => {
      if (!here) return;
      setTold(t);
      if (t.ok) window.setTimeout(() => window.close(), 1200);
    });
    return () => {
      here = false;
    };
  }, []);
  return (
    <GardenDoor title={!told ? "Connecting" : told.ok ? "Connected" : "Not connected"}>
      <p role="status">
        {!told
          ? "One moment."
          : told.ok
            ? `Rubric Garden can now make files in the Drive of ${told.email}. You can close this window.`
            : `${told.message}.`}
      </p>
      <a href="/garden">Open Rubric Garden</a>
    </GardenDoor>
  );
}
