import { z } from "zod";

import { finish, GoogleError, personOf, start, status, unlink, useTool } from "./google.server";
import { bearer } from "./owner.server";

const asked = z.discriminatedUnion("do", [
  z.object({ do: z.literal("status") }),
  z.object({ do: z.literal("start"), origin: z.string().max(300) }),
  z.object({ do: z.literal("finish"), code: z.string().max(4000), state: z.string().max(4000) }),
  z.object({ do: z.literal("unlink") }),
  z.object({ do: z.literal("tool"), name: z.string().max(60), input: z.unknown() }),
]);
const say = (code: number, body: unknown) =>
  Response.json(body, { status: code, headers: { "cache-control": "no-store" } });

export async function answerGoogle(request: Request): Promise<Response> {
  try {
    const who = await personOf(bearer(request));
    if (!who) return say(401, { code: "session_expired", message: "Sign in again" });
    const read = asked.safeParse(await request.json().catch(() => null));
    if (!read.success)
      return say(400, { code: "invalid_argument", message: "This request could not be read" });
    const q = read.data;
    if (q.do === "status") return say(200, await status(who));
    if (q.do === "start") return say(200, await start(who, q.origin));
    if (q.do === "finish") return say(200, await finish(who, q.code, q.state));
    if (q.do === "tool") return say(200, await useTool(who, q.name, q.input));
    await unlink(who);
    return say(200, { ok: true });
  } catch (e) {
    if (e instanceof GoogleError) return say(e.status, { code: e.code, message: e.message });
    return say(503, { code: "server_unavailable", message: "Google could not be reached" });
  }
}

/**
 * Google sends the person back here. What it says goes behind a # to the page /connected: there it does not end up in
 * any log, and the sign-in of the app itself does not take Google's code for one of its own.
 */
export function backFromGoogle(request: Request): Response {
  const q = new URL(request.url).searchParams;
  const on = new URLSearchParams();
  for (const [from, to] of [
    ["code", "c"],
    ["state", "s"],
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
}
