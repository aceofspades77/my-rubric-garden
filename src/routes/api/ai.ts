import { createFileRoute } from "@tanstack/react-router";

import { answerAi } from "@/lib/ai-api.server";

/** The person's own AI accounts. */
export const Route = createFileRoute("/api/ai")({
  server: { handlers: { POST: ({ request }) => answerAi(request) } },
});
