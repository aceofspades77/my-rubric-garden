import {
  type AnswerEvent,
  Failure,
  JSON_ONLY,
  type Paid,
  type Question,
  text,
  webAddress,
} from "./claude.server";
import { OPENAI_MODEL, OPENAI_PRICE } from "./claude-model";
import { eventLines } from "./event-lines";

// ---- the parts of OpenAI's Responses format that are used here ----
interface Usage {
  input_tokens?: number;
  input_tokens_details?: { cached_tokens?: number };
  output_tokens?: number;
}
interface Item {
  type?: string;
  content?: { type?: string; annotations?: { type?: string; url?: unknown; title?: unknown }[] }[];
}
interface OpenAIEvent {
  type?: string;
  delta?: unknown;
  code?: string;
  response?: {
    model?: string;
    output?: Item[];
    usage?: Usage;
    error?: { code?: string } | null;
    incomplete_details?: { reason?: string } | null;
  };
}

function dollars(u: Usage, searches: number): number {
  const all = u.input_tokens ?? 0;
  const cached = u.input_tokens_details?.cached_tokens ?? 0;
  const price = all > OPENAI_PRICE.longFrom ? OPENAI_PRICE.long : OPENAI_PRICE.short;
  return (
    (all - cached) * price.input +
    cached * price.cached +
    (u.output_tokens ?? 0) * price.output +
    searches * OPENAI_PRICE.search
  );
}

function refusal(status: number, code: string): Failure {
  if (status === 401) return new Failure("bad_key", "OpenAI did not accept your API key.");
  if (status === 403 || code === "model_not_found")
    return new Failure("bad_key", "Your OpenAI API key is not allowed to use this model.");
  if (/insufficient_quota|credit_balance|spend_limit/.test(code))
    return new Failure(
      "key_empty",
      "Your OpenAI account has no credit left, or reached its limit.",
    );
  if (status === 429 || code === "rate_limit_exceeded")
    return new Failure("rate_limited", "OpenAI is busy. Wait a moment.");
  if (status === 413 || code === "context_length_exceeded")
    return new Failure("prompt_too_large", "This is too long to send.");
  if (/image/.test(code))
    return new Failure("image_rejected", "OpenAI could not read one of the pictures.");
  return new Failure("upstream_error", "OpenAI could not be reached.");
}

/** Asks OpenAI on the person's own account and hands the answer on while it is being written. */
export async function* answerOpenAI(
  q: Question,
  key: string,
  signal: AbortSignal,
): AsyncGenerator<AnswerEvent> {
  let cost = 0;
  const paid = (): Paid => ({ by: "openai", amount: cost });
  const last = q.messages.length - 1;
  const input = q.messages.map((m, i) =>
    i === last && q.images.length
      ? {
          role: m.role,
          content: [
            ...q.images.map((p) => ({
              type: "input_image",
              image_url: `data:${p.type};base64,${p.data}`,
            })),
            { type: "input_text", text: m.content },
          ],
        }
      : m,
  );
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        reasoning: { effort: q.effort },
        store: false,
        stream: true,
        max_output_tokens: 64_000,
        input,
        ...(q.json ? { instructions: JSON_ONLY } : {}),
        ...(q.search ? { tools: [{ type: "web_search" }] } : {}),
      }),
      signal,
    });
    if (!res.ok || !res.body) {
      const said = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
      throw refusal(res.status, text(said?.error?.code));
    }
    let refused = false;
    for await (const e of eventLines<OpenAIEvent>(res.body)) {
      const r = e.response;
      if (e.type === "response.output_text.delta") {
        const d = text(e.delta);
        if (d) yield { t: "text", d };
      } else if (e.type === "response.refusal.delta") refused = true;
      else if (e.type === "error" || e.type === "response.failed") {
        cost += dollars(r?.usage ?? {}, 0);
        throw refusal(0, text(r?.error?.code ?? e.code));
      } else if (e.type === "response.completed" || e.type === "response.incomplete") {
        const output = r?.output ?? [];
        cost += dollars(r?.usage ?? {}, output.filter((o) => o.type === "web_search_call").length);
        if (refused || r?.incomplete_details?.reason === "content_filter")
          throw new Failure("refused", "OpenAI declined to answer this.");
        const cited = new Map<string, string>();
        for (const a of output
          .flatMap((o) => o.content ?? [])
          .flatMap((c) => c.annotations ?? [])) {
          const url = a.type === "url_citation" ? webAddress(a.url) : "";
          if (url) cited.set(url, text(a.title));
        }
        yield {
          t: "end",
          model: r?.model ?? OPENAI_MODEL,
          truncated: e.type === "response.incomplete",
          sources: [...cited].map(([url, title]) => ({ url, title })),
          paid: paid(),
        };
        return;
      }
    }
    throw new Failure("upstream_error", "The connection to OpenAI dropped part way.");
  } catch (error) {
    const known =
      error instanceof Failure
        ? error
        : signal.aborted
          ? new Failure("cancelled", "Stopped.")
          : new Failure("upstream_error", "OpenAI could not be reached.");
    // only what kind of failure it was: never the question, the answer or OpenAI's own words
    if (known.code !== "cancelled") console.error("[ask] openai_key", known.code);
    yield { t: "error", code: known.code, message: known.message, paid: paid() };
  }
}
