import { createFileRoute } from "@tanstack/react-router";

import { answer, hasOwnKey, questionSchema, type AnswerEvent } from "@/lib/claude.server";
import { bearer, isOwnerToken } from "@/lib/owner.server";

const say = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
const refused = () => say(401, { code: "session_expired", message: "Sign in again." });

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      /** Is there a Claude API key of the owner's own? Only yes or no, never the key. */
      GET: async ({ request }) => {
        if (!(await isOwnerToken(bearer(request)))) return refused();
        return say(200, { ownKey: hasOwnKey() });
      },
      /** A question for Claude. The answer comes back piece by piece, as server-sent events (see AnswerEvent). */
      POST: async ({ request }) => {
        if (!(await isOwnerToken(bearer(request)))) return refused();
        const parsed = questionSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success)
          return say(400, {
            code: "invalid_argument",
            message: "This question could not be read.",
          });

        const stop = new AbortController();
        request.signal.addEventListener("abort", () => stop.abort(), { once: true });
        const bytes = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          async start(out) {
            const write = (s: string) => {
              if (!stop.signal.aborted) out.enqueue(bytes.encode(s));
            };
            // Claude can think for minutes before the first word. A line now and then keeps the connection open, and is
            // how a page that was closed or pressed Stop is noticed: nobody pays for an answer that nobody waits for.
            const beat = setInterval(() => write(": thinking\n\n"), 2_500);
            write(": asked\n\n");
            try {
              for await (const e of answer(parsed.data, stop.signal))
                write(`data: ${JSON.stringify(e satisfies AnswerEvent)}\n\n`);
            } finally {
              clearInterval(beat);
              if (!stop.signal.aborted) out.close();
            }
          },
          cancel() {
            stop.abort();
          },
        });
        return new Response(body, {
          headers: {
            "content-type": "text/event-stream; charset=utf-8",
            "cache-control": "no-store, no-transform",
          },
        });
      },
    },
  },
});
