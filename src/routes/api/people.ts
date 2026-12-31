import { createFileRoute } from "@tanstack/react-router";

import { answerPeople } from "@/lib/people.server";

/** The owner's list of who may sign in. */
export const Route = createFileRoute("/api/people")({
  server: { handlers: { POST: ({ request }) => answerPeople(request) } },
});
