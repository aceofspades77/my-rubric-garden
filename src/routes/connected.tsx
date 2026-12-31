import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { GardenDoor } from "@/components/GardenDoor";
import { cameWhole, takeAnswer, tellGarden } from "@/lib/account-link";

export const Route = createFileRoute("/connected")({
  ssr: false,
  head: () => ({ meta: [{ title: "Your account and Rubric Garden" }] }),
  component: Connected,
});

type Answer = Awaited<ReturnType<typeof takeAnswer>>;
// once for each visit: a code works a single time, and React may run an effect twice
let taking: Promise<Answer> | null = null;
function take(): Promise<Answer> {
  if (!taking) {
    const { hash } = window.location;
    const whole = cameWhole();
    window.history.replaceState(null, "", "/connected");
    taking = takeAnswer(hash).then((t) => {
      const { kind, ...told } = t;
      tellGarden(kind, told);
      if (whole) window.location.replace("/garden");
      return t;
    });
  }
  return taking;
}

/** The end of the small window that connects an account, or a stop on the way from signing in to the garden. */
function Connected() {
  const [told, setTold] = useState<Answer | null>(null);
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
  const done =
    told?.kind === "claude"
      ? "Your Claude organization answers your questions from now on."
      : `Rubric Garden can now work with files in the Drive of ${told?.ok ? told.email : ""}.`;
  return (
    <GardenDoor title={!told ? "Connecting" : told.ok ? "Connected" : "Not connected"}>
      <p role="status">
        {!told
          ? "One moment."
          : told.ok
            ? `${done} You can close this window.`
            : `${told.message}.`}
      </p>
      <a href="/garden">Open Rubric Garden</a>
    </GardenDoor>
  );
}
