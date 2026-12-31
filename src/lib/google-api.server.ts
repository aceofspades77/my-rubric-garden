import { z } from "zod";

import { finish, pickKit, start, status, unlink, useTool } from "./google.server";
import { answering } from "./person.server";

const asked = z.discriminatedUnion("do", [
  z.object({ do: z.literal("status") }),
  z.object({
    do: z.literal("start"),
    origin: z.string().max(300),
    hint: z.email().max(320).optional(),
  }),
  z.object({ do: z.literal("pick") }),
  z.object({ do: z.literal("finish"), code: z.string().max(4000), state: z.string().max(4000) }),
  z.object({ do: z.literal("unlink") }),
  z.object({ do: z.literal("tool"), name: z.string().max(60), input: z.unknown() }),
]);
export const answerGoogle = answering(asked, "Google could not be reached", async (who, q) => {
  if (q.do === "status") return status(who);
  if (q.do === "start") return start(who, q.origin, q.hint);
  if (q.do === "pick") return pickKit(who);
  if (q.do === "finish") return finish(who, q.code, q.state);
  if (q.do === "tool") return useTool(who, q.name, q.input);
  await unlink(who);
  return { ok: true };
});

/**
 * Google and Anthropic send the person back here. What they say goes behind a # to the page /connected: there it does not end up in
 * any log, and the sign-in of the app itself does not take their code for one of its own.
 */
const back =
  (kind: "google" | "claude") =>
  (request: Request): Response => {
    const q = new URL(request.url).searchParams;
    const on = new URLSearchParams({ k: kind });
    for (const [from, to] of [
      ["code", "c"],
      ["state", "s"],
      ["iss", "i"],
      ["error", "e"],
    ] as const) {
      const v = q.get(from);
      if (v) on.set(to, v);
    }
    return new Response(null, {
      status: 302,
      headers: {
        location: `/connected#${on}`,
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    });
  };
export const backFromGoogle = back("google");
export const backFromClaude = back("claude");
