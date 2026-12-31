import { createFileRoute } from "@tanstack/react-router";

import { answerGoogle } from "@/lib/google-api.server";

/** The person's own Google account: connecting it, and working on the files this app made in it. */
export const Route = createFileRoute("/api/google")({
  server: { handlers: { POST: ({ request }) => answerGoogle(request) } },
});
