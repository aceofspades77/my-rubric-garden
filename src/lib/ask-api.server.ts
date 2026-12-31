import { answer, questionSchema, type AnswerEvent } from "./claude.server";
import { answerOpenAI } from "./openai.server";
import { bearer } from "./owner.server";
import { hasSiteKey, payerFor, type Payer } from "./payer.server";
import { personOf, Refusal, roleOf } from "./person.server";

const say = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
const refused = () => say(401, { code: "session_expired", message: "Sign in again." });

/** Is there a Claude API key of the site's own? Only yes or no, never the key, and only for the owner. */
export async function howAsked(request: Request): Promise<Response> {
  const who = await personOf(bearer(request));
  if (!who) return refused();
  return say(200, { ownKey: hasSiteKey() && (await roleOf(who)) === "owner" });
}

/** A question for the person's own AI account. The answer comes back piece by piece, as server-sent events (see AnswerEvent). */
export async function answerQuestion(request: Request): Promise<Response> {
  const who = await personOf(bearer(request));
  const role = who && (await roleOf(who));
  if (!who || !role) return refused();
  const parsed = questionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return say(400, { code: "invalid_argument", message: "This question could not be read." });
  const q = parsed.data;
  let payer: Payer;
  try {
    payer = await payerFor(who, role, q.pay);
  } catch (e) {
    if (e instanceof Refusal) return say(e.status, { code: e.code, message: `${e.message}.` });
    return say(503, { code: "upstream_error", message: "Your account did not answer." });
  }

  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort(), { once: true });
  const events =
    payer.by === "openai_key"
      ? answerOpenAI(q, payer.key, stop.signal)
      : answer(q, payer, stop.signal);
  const bytes = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const write = (s: string) => {
        if (!stop.signal.aborted) out.enqueue(bytes.encode(s));
      };
      // The model can think for minutes before the first word. A line now and then keeps the connection open, and is
      // how a page that was closed or pressed Stop is noticed: nobody pays for an answer that nobody waits for.
      const beat = setInterval(() => write(": thinking\n\n"), 2_500);
      write(": asked\n\n");
      try {
        for await (const e of events) write(`data: ${JSON.stringify(e satisfies AnswerEvent)}\n\n`);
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
}
