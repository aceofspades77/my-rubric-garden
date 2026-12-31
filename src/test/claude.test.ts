import { beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({
  asked: [] as Record<string, unknown>[],
  replies: [] as unknown[],
}));
vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...(await original<typeof import("@lovable.dev/ai-gateway")>()),
  streamMessage: async (payload: Record<string, unknown>) => {
    gateway.asked.push(structuredClone(payload));
    const reply = gateway.replies.shift();
    if (reply instanceof Error) throw reply;
    return (async function* () {
      yield* reply as object[];
    })();
  },
}));

import { answer, questionSchema, type AnswerEvent } from "@/lib/claude.server";
import { eventLines } from "@/lib/event-lines";

const start = {
  type: "message_start",
  message: { model: "claude-fable-5-2", usage: { input_tokens: 1000, output_tokens: 1 } },
};
const words = (...parts: string[]) => [
  { type: "content_block_start", index: 1, content_block: { type: "text", text: "" } },
  ...parts.map((text) => ({
    type: "content_block_delta",
    index: 1,
    delta: { type: "text_delta", text },
  })),
  { type: "content_block_stop", index: 1 },
];
const end = (stop_reason: string, usage: object = { output_tokens: 500 }) => ({
  type: "message_delta",
  delta: { stop_reason },
  usage,
});

async function ask(question: object): Promise<AnswerEvent[]> {
  const q = questionSchema.parse({
    messages: [{ role: "user", content: "Hello" }],
    pay: "lovable",
    ...question,
  });
  const out: AnswerEvent[] = [];
  for await (const e of answer(q, { by: "lovable" }, new AbortController().signal)) out.push(e);
  return out;
}

beforeEach(() => {
  gateway.asked.length = 0;
  gateway.replies.length = 0;
});

describe("asking Claude through Lovable", () => {
  it("asks the chosen model at high effort and hands the text on", async () => {
    gateway.replies.push([start, ...words("Good ", "morning"), end("end_turn")]);
    const out = await ask({});
    expect(gateway.asked[0]).toMatchObject({
      model: "anthropic/claude-fable-5-2",
      output_config: { effort: "high" },
    });
    expect(out.slice(0, 2)).toEqual([
      { t: "text", d: "Good " },
      { t: "text", d: "morning" },
    ]);
    expect(out.at(-1)).toMatchObject({
      t: "end",
      model: "claude-fable-5-2",
      truncated: false,
      paid: { by: "lovable" },
    });
    const last = out.at(-1);
    expect(last?.t === "end" && last.paid.amount).toBeCloseTo(0.112);
  });

  it("goes on after a pause, with what there was so far", async () => {
    const search = [
      {
        type: "content_block_start",
        index: 0,
        content_block: { type: "server_tool_use", id: "s1", name: "web_search", input: {} },
      },
      {
        type: "content_block_delta",
        index: 0,
        delta: { type: "input_json_delta", partial_json: '{"query":"dogs"}' },
      },
      { type: "content_block_stop", index: 0 },
    ];
    gateway.replies.push(
      [start, ...search, end("pause_turn")],
      [start, ...words("Found it"), end("end_turn")],
    );
    const out = await ask({ search: true });
    const messages = gateway.asked[1]?.["messages"] as { role: string; content: unknown }[];
    expect(messages.at(-1)).toEqual({
      role: "assistant",
      content: [
        { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "dogs" } },
      ],
    });
    expect(out.at(-1)?.t).toBe("end");
  });

  it("tells a refusal and a dropped connection apart", async () => {
    gateway.replies.push([start, end("refusal")], [start, ...words("Half")]);
    expect((await ask({})).at(-1)).toMatchObject({ t: "error", code: "refused" });
    expect((await ask({})).at(-1)).toMatchObject({ t: "error", code: "upstream_error" });
  });
});

describe("event lines", () => {
  it("puts events together that arrive in pieces, and skips the lines that only keep the connection open", async () => {
    const bytes = new TextEncoder().encode(': thinking\n\ndata: {"a":"é"}\n\ndata: {"a":2}\n\n');
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const b of bytes) c.enqueue(new Uint8Array([b]));
        c.close();
      },
    });
    const got: unknown[] = [];
    for await (const e of eventLines(body)) got.push(e);
    expect(got).toEqual([{ a: "é" }, { a: 2 }]);
  });
});
