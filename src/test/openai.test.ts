import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { questionSchema, type AnswerEvent } from "@/lib/claude.server";
import { answerOpenAI } from "@/lib/openai.server";

let sent: { url: string; headers: Headers; body: Record<string, unknown>; signal: AbortSignal }[];
let reply: () => Response;

const stream = (...list: object[]) =>
  new Response(list.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join(""));
const text = (delta: string) => ({ type: "response.output_text.delta", delta });
const done = (more: object = {}, type = "response.completed") => ({
  type,
  response: { model: "gpt-6.3-astra", output: [], usage: {}, ...more },
});
const refuse =
  (status: number, code: string, message = "") =>
  () =>
    Response.json({ error: { code, message } }, { status });

async function ask(question: object = {}, signal = new AbortController().signal) {
  const q = questionSchema.parse({ messages: [{ role: "user", content: "Hello" }], ...question });
  const out: AnswerEvent[] = [];
  for await (const e of answerOpenAI(q, "sk-proj-mine", signal)) out.push(e);
  return out;
}

beforeEach(() => {
  sent = [];
  reply = () => stream(text("Hi"), done());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({
      url,
      headers: new Headers(init.headers),
      body: JSON.parse(init.body as string) as Record<string, unknown>,
      signal: init.signal as AbortSignal,
    });
    return reply();
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("asking OpenAI", () => {
  it("asks the chosen model at high effort, and has nothing kept there", async () => {
    await ask({
      messages: [
        { role: "user", content: "One" },
        { role: "assistant", content: "Two" },
        { role: "user", content: "Three" },
      ],
    });
    expect(sent[0]?.url).toBe("https://api.openai.com/v1/responses");
    expect(sent[0]?.headers.get("authorization")).toBe("Bearer sk-proj-mine");
    expect(sent[0]?.body).toEqual({
      model: "gpt-6.3-astra",
      reasoning: { effort: "high" },
      store: false,
      stream: true,
      max_output_tokens: 64000,
      input: [
        { role: "user", content: "One" },
        { role: "assistant", content: "Two" },
        { role: "user", content: "Three" },
      ],
    });
  });
  it("sends pictures before the text, and asks for JSON or a web search only when wanted", async () => {
    await ask({ images: [{ type: "image/png", data: "AAAA" }], json: true, search: true });
    expect(sent[0]?.body["input"]).toEqual([
      {
        role: "user",
        content: [
          { type: "input_image", image_url: "data:image/png;base64,AAAA" },
          { type: "input_text", text: "Hello" },
        ],
      },
    ]);
    expect(sent[0]?.body["tools"]).toEqual([{ type: "web_search" }]);
    expect(sent[0]?.body["instructions"]).toMatch(/one JSON value and nothing else/);
  });
  it("hands on the text, the sources and the price", async () => {
    const cite = (url: string, title: string) => ({ type: "url_citation", url, title });
    reply = () =>
      stream(
        text("Good "),
        text("morning"),
        done({
          output: [
            { type: "web_search_call" },
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  annotations: [
                    cite("https://a.test", "A"),
                    cite("https://a.test", "A"),
                    cite("javascript:alert(1)", "Bad"),
                  ],
                },
              ],
            },
          ],
          usage: {
            input_tokens: 1000,
            input_tokens_details: { cached_tokens: 500 },
            output_tokens: 1000,
          },
        }),
      );
    const out = await ask();
    expect(out.slice(0, 2)).toEqual([
      { t: "text", d: "Good " },
      { t: "text", d: "morning" },
    ]);
    const end = out[2];
    expect(end).toMatchObject({
      t: "end",
      model: "gpt-6.3-astra",
      truncated: false,
      sources: [{ url: "https://a.test", title: "A" }],
    });
    expect(end?.t === "end" && end.paid).toEqual({ by: "openai", amount: expect.closeTo(0.0542) });
  });
  it("counts long questions at the higher price", async () => {
    reply = () => stream(done({ usage: { input_tokens: 300_000, output_tokens: 1000 } }));
    const end = (await ask()).at(-1);
    expect(end?.t === "end" && end.paid.amount).toBeCloseTo(4.86);
  });
  it("tells a cut answer, a refusal and a dropped connection apart", async () => {
    const cut = (reason: string) =>
      stream(text("Half"), done({ incomplete_details: { reason } }, "response.incomplete"));
    reply = () => cut("max_output_tokens");
    expect((await ask()).at(-1)).toMatchObject({ t: "end", truncated: true });
    reply = () => cut("content_filter");
    expect((await ask()).at(-1)).toMatchObject({ t: "error", code: "refused" });
    reply = () => stream({ type: "response.refusal.delta", delta: "I cannot" }, done());
    expect((await ask()).at(-1)).toMatchObject({ t: "error", code: "refused" });
    reply = () => stream(text("Half"));
    expect((await ask()).at(-1)).toMatchObject({ t: "error", code: "upstream_error" });
    reply = () => stream(done({ error: { code: "server_error" } }, "response.failed"));
    expect((await ask()).at(-1)).toMatchObject({ t: "error", code: "upstream_error" });
  });
  it.each([
    [401, "invalid_api_key", "bad_key"],
    [403, "model_not_found", "bad_key"],
    [429, "insufficient_quota", "key_empty"],
    [429, "credit_balance_exhausted", "key_empty"],
    [429, "project_spend_limit_exceeded", "key_empty"],
    [429, "rate_limit_exceeded", "rate_limited"],
    [400, "context_length_exceeded", "prompt_too_large"],
    [500, "server_error", "upstream_error"],
  ])("answers %i %s with %s, and names OpenAI", async (status, code, ours) => {
    reply = refuse(status, code);
    const end = (await ask()).at(-1);
    expect(end).toMatchObject({ t: "error", code: ours });
    expect(end?.t === "error" && end.message).toMatch(ours === "prompt_too_large" ? /./ : /OpenAI/);
  });
  it("stops at OpenAI too when the person stops, and never logs the words", async () => {
    const stop = new AbortController();
    reply = () => {
      stop.abort();
      throw new DOMException("stopped", "AbortError");
    };
    expect((await ask({}, stop.signal)).at(-1)).toMatchObject({ code: "cancelled" });
    expect(sent[0]?.signal).toBe(stop.signal);
    reply = refuse(400, "odd", "Hello is in here");
    await ask();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("Hello");
  });
});
