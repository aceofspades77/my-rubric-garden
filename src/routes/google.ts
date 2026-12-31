import { createFileRoute } from "@tanstack/react-router";

import { backFromGoogle } from "@/lib/google-api.server";

/** The address registered with Google (Authorized redirect URI). */
export const Route = createFileRoute("/google")({
  server: { handlers: { GET: ({ request }) => backFromGoogle(request) } },
});
