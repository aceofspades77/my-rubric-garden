import { createFileRoute } from "@tanstack/react-router";

import { backFromClaude } from "@/lib/google-api.server";

/** The address registered with Anthropic for linking a Claude organization (Redirect URI). */
export const Route = createFileRoute("/claude")({
  server: { handlers: { GET: ({ request }) => backFromClaude(request) } },
});
