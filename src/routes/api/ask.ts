import { createFileRoute } from "@tanstack/react-router";

import { answerQuestion, howAsked } from "@/lib/ask-api.server";

/** Questions of the page to the AI account of whoever asks. */
export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      GET: ({ request }) => howAsked(request),
      POST: ({ request }) => answerQuestion(request),
    },
  },
});
