import Anthropic from "@anthropic-ai/sdk";
import {
  AuthenticationError,
  CancelledError,
  ConfigurationError,
  GatewayError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
  RequestRejectedError,
  streamMessage,
} from "@lovable.dev/ai-gateway";
import { z } from "zod";

import { CLAUDE_MODEL, CREDITS_PER_DOLLAR, PRICE } from "./claude-model";
import type { ClaudePayer } from "./payer.server";

/** One question of the page. */
export const questionSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4_000_000) }))
    .min(1)
    .max(400),
  images: z
    .array(
      z.object({
        type: z.enum(["image/png", "image/jpeg", "image/gif", "image/webp"]),
        data: z.string().min(1).max(7_500_000),
      }),
    )
    .max(6)
    .default([]),
  json: z.boolean().default(false),
  search: z.boolean().default(false),
  effort: z.enum(["low", "medium", "high"]).default("high"),
  /** Who pays. auto: the account the person chose. lovable: the owner's credits, for the owner only. */
  pay: z.enum(["auto", "lovable"]).default("auto"),
});
export type Question = z.infer<typeof questionSchema>;

export interface Source {
  url: string;
  title: string;
}

/** What an answer cost: Lovable credits, or dollars on somebody's Anthropic or OpenAI account. */
export interface Paid {
  by: "lovable" | "key" | "claude" | "openai";
  amount: number;
}

/** What goes back to the page, one after the other: pieces of text, then either the end or an error. */
export type AnswerEvent =
  | { t: "text"; d: string }
  | { t: "end"; model: string; truncated: boolean; sources: Source[]; paid: Paid }
  | { t: "error"; code: string; message: string; paid: Paid };

// ---- the parts of Claude's Messages format that are used here ----
interface Usage {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
}
type Block = { type: string } & Record<string, unknown>;
interface ClaudeEvent {
  type: string;
  index?: number;
  message?: { model?: string; usage?: Usage; container?: { id?: string } | null };
  content_block?: Block;
  delta?: Record<string, unknown> & { type?: string; stop_reason?: string | null };
  usage?: Usage;
}
type Payload = Record<string, unknown>;
type Send = (payload: Payload, signal: AbortSignal) => Promise<AsyncIterable<ClaudeEvent>>;

/** Through Lovable. The package only lists models it ships types for; the gateway itself knows Claude's. */
const throughLovable: Send = (payload, signal) =>
  (streamMessage as unknown as (p: Payload, o: { signal: AbortSignal }) => ReturnType<Send>)(
    { ...payload, model: `anthropic/${CLAUDE_MODEL}` },
    { signal },
  );

/** Straight to Anthropic, on the account of whoever pays. If the model declines, Anthropic lets another Claude model answer. */
const onAccount =
  (payer: Exclude<ClaudePayer, { by: "lovable" }>): Send =>
  async (payload, signal) => {
    const client = new Anthropic(
      // both are always named: what is left out, the library looks for among the site's own secrets
      payer.by === "claude"
        ? { apiKey: null, authToken: payer.token }
        : { apiKey: payer.key, authToken: null },
    );
    const params = {
      ...payload,
      stream: true,
      fallbacks: "default",
      betas: ["server-side-fallback-2026-07-01"],
    };
    const stream = await client.beta.messages.create(
      params as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming,
      { signal },
    );
    return stream as unknown as AsyncIterable<ClaudeEvent>;
  };

export const JSON_ONLY =
  "Reply with one JSON value and nothing else: no words before or after it, and no code fence.";
/** Newest first. A gateway that does not know the newest one gets the older one, and one that offers none answers without. */
const SEARCH_TOOLS = ["web_search_20260318", "web_search_20250305"];

export const text = (v: unknown) => (typeof v === "string" ? v : "");
export const webAddress = (v: unknown) =>
  typeof v === "string" && /^https?:\/\//i.test(v) ? v : "";

function dollars(u: Usage): number {
  return (
    (u.input_tokens ?? 0) * PRICE.input +
    (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
    (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
    (u.output_tokens ?? 0) * PRICE.output +
    (u.server_tool_use?.web_search_requests ?? 0) * PRICE.search
  );
}

const rejected = (e: unknown) =>
  e instanceof RequestRejectedError || e instanceof Anthropic.BadRequestError;

async function open(send: Send, payload: Payload, search: boolean, signal: AbortSignal) {
  for (const type of search ? SEARCH_TOOLS : []) {
    try {
      return await send({ ...payload, tools: [{ type, name: "web_search", max_uses: 8 }] }, signal);
    } catch (error) {
      if (!rejected(error)) throw error;
    }
  }
  return send(payload, signal);
}

/** Puts one event into the blocks of the reply so far. They are only needed when Claude pauses and is asked to go on. */
function keep(blocks: Block[], e: ClaudeEvent): void {
  const i = e.index ?? 0;
  if (e.type === "content_block_start" && e.content_block) {
    blocks[i] = { ...e.content_block };
    return;
  }
  const b = blocks[i];
  if (!b) return;
  if (e.type === "content_block_stop" && typeof b["partial"] === "string") {
    b["input"] = JSON.parse(b["partial"] || "{}");
    delete b["partial"];
  }
  if (e.type !== "content_block_delta" || !e.delta) return;
  const d = e.delta;
  if (d.type === "text_delta") b["text"] = text(b["text"]) + text(d["text"]);
  else if (d.type === "thinking_delta") b["thinking"] = text(b["thinking"]) + text(d["thinking"]);
  else if (d.type === "signature_delta") b["signature"] = text(d["signature"]);
  else if (d.type === "input_json_delta")
    b["partial"] = text(b["partial"]) + text(d["partial_json"]);
  else if (d.type === "citations_delta") {
    b["citations"] = [...(Array.isArray(b["citations"]) ? b["citations"] : []), d["citation"]];
  }
}

/** Asks Claude and hands the answer on while it is being written. */
export async function* answer(
  q: Question,
  payer: ClaudePayer,
  signal: AbortSignal,
): AsyncGenerator<AnswerEvent> {
  const send = payer.by === "lovable" ? throughLovable : onAccount(payer);
  let cost = 0;
  const paid = (): Paid =>
    payer.by === "lovable"
      ? { by: "lovable", amount: cost * CREDITS_PER_DOLLAR }
      : { by: payer.by === "claude" ? "claude" : "key", amount: cost };
  let model = "";
  let container = "";
  const cited = new Map<string, string>();
  const found = new Map<string, string>();
  try {
    if (!CLAUDE_MODEL)
      throw new Failure("sampling_disabled", "Direct answers are switched off here.");
    const last = q.messages[q.messages.length - 1];
    if (!last || last.role !== "user")
      throw new Failure("invalid_argument", "The last message has to be a question.");
    const messages: { role: string; content: unknown }[] = q.messages.slice(0, -1);
    messages.push({
      role: "user",
      content: q.images.length
        ? [
            ...q.images.map((p) => ({
              type: "image",
              source: { type: "base64", media_type: p.type, data: p.data },
            })),
            { type: "text", text: last.content },
          ]
        : last.content,
    });
    // A long web search pauses now and then. What there is so far is sent back, and Claude goes on from there.
    for (let round = 0; ; round++) {
      const blocks: Block[] = [];
      let usage: Usage = {};
      let stop = "";
      const payload = {
        model: CLAUDE_MODEL,
        max_tokens: 64_000,
        messages,
        output_config: { effort: q.effort },
        ...(q.json ? { system: JSON_ONLY } : {}),
        ...(container ? { container } : {}),
      };
      const stream = await open(send, payload, q.search, signal);
      try {
        for await (const e of stream) {
          if (q.search) keep(blocks, e);
          if (e.type === "message_start") {
            model = e.message?.model ?? model;
            container = e.message?.container?.id ?? container;
            usage = { ...e.message?.usage };
          } else if (
            e.type === "content_block_start" &&
            e.content_block?.type === "web_search_tool_result"
          ) {
            const list = e.content_block["content"];
            for (const r of Array.isArray(list) ? (list as Record<string, unknown>[]) : []) {
              const url = webAddress(r["url"]);
              if (url) found.set(url, text(r["title"]));
            }
          } else if (e.type === "content_block_start" && e.content_block?.type === "fallback") {
            model =
              text((e.content_block["to"] as Record<string, unknown> | undefined)?.["model"]) ||
              model;
          } else if (e.type === "content_block_delta" && e.delta?.type === "text_delta") {
            const d = text(e.delta["text"]);
            if (d) yield { t: "text", d };
          } else if (e.type === "content_block_delta" && e.delta?.type === "citations_delta") {
            const c = e.delta["citation"] as Record<string, unknown> | undefined;
            const url = webAddress(c?.["url"]);
            if (url) cited.set(url, text(c?.["title"]));
          } else if (e.type === "message_delta") {
            stop = e.delta?.stop_reason ?? stop;
            container =
              text((e.delta?.["container"] as Record<string, unknown> | undefined)?.["id"]) ||
              container;
            usage = { ...usage, ...e.usage };
          }
        }
      } finally {
        cost += dollars(usage);
      }
      if (stop === "pause_turn" && round < 6) {
        messages.push({ role: "assistant", content: blocks.filter(Boolean) });
        continue;
      }
      if (stop === "refusal") throw new Failure("refused", "Claude declined to answer this.");
      if (!stop) throw new Failure("upstream_error", "The connection to Claude dropped part way.");
      yield {
        t: "end",
        model: model.replace(/^anthropic\//, ""),
        truncated: ["max_tokens", "model_context_window_exceeded", "pause_turn"].includes(stop),
        sources: [...(cited.size ? cited : found)].map(([url, title]) => ({ url, title })),
        paid: paid(),
      };
      return;
    }
  } catch (error) {
    const { code, message } = (payer.by === "claude" && linkTrouble(error)) || explain(error);
    if (code !== "cancelled") {
      // Never the question or the answer: toJSON leaves out whatever could quote them, and of the others only the kind is kept.
      const what =
        error instanceof GatewayError
          ? error.toJSON()
          : error instanceof Anthropic.APIError
            ? `${error.name} ${error.status ?? ""} ${error.requestID ?? ""}`
            : error instanceof Error
              ? error.name
              : "";
      console.error("[ask]", payer.by, code, what);
    }
    yield { t: "error", code, message, paid: paid() };
  }
}

/** A failure with one of the codes the page has words for. */
export class Failure extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** What only a linked Claude organization can answer: the link has ended, or it cannot pay. */
function linkTrouble(error: unknown): { code: string; message: string } | null {
  if (!(error instanceof Anthropic.APIError)) return null;
  const why = (error as { errorCode?: string | null }).errorCode ?? "";
  if (
    error.status === 402 ||
    error.type === "billing_error" ||
    why === "user_profile_not_billable" ||
    why.startsWith("linked_organization_")
  )
    return {
      code: "claude_empty",
      message: "Your Claude organization has no credit left, or reached its cap for this site.",
    };
  if (error.status === 401 || why === "user_profile_billing_not_authorized")
    return { code: "claude_again", message: "Link your Claude organization again, under More." };
  return null;
}

function explain(error: unknown): { code: string; message: string } {
  if (error instanceof Failure) return { code: error.code, message: error.message };
  if (
    error instanceof CancelledError ||
    error instanceof Anthropic.APIUserAbortError ||
    (error instanceof Error && error.name === "AbortError")
  ) {
    return { code: "cancelled", message: "Stopped." };
  }
  // Lovable's side
  if (error instanceof PaymentRequiredError)
    return { code: "no_credits", message: "Your Lovable credits are used up." };
  if (
    error instanceof PermissionDeniedError ||
    error instanceof AuthenticationError ||
    error instanceof ConfigurationError
  ) {
    return { code: "sampling_disabled", message: "Lovable did not let this app ask Claude." };
  }
  // the owner's own key
  if (error instanceof Anthropic.AuthenticationError)
    return { code: "bad_key", message: "Anthropic did not accept your Claude API key." };
  if (
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.NotFoundError
  ) {
    return {
      code: "bad_key",
      message: "Your Claude API key is not allowed to use this Claude model.",
    };
  }
  const rejection =
    error instanceof RequestRejectedError
      ? (error.remoteMessage ?? "")
      : error instanceof Anthropic.APIError
        ? error.message
        : "";
  if (/credit balance|billing/i.test(rejection))
    return { code: "key_empty", message: "Your Anthropic account has no credit left." };
  if (
    error instanceof RateLimitError ||
    error instanceof Anthropic.RateLimitError ||
    error instanceof Anthropic.OverloadedError
  ) {
    return { code: "rate_limited", message: "Claude is busy. Wait a moment." };
  }
  if (
    error instanceof Anthropic.ContentTooLargeError ||
    /too long|too large|maximum context|exceed/i.test(rejection)
  ) {
    return { code: "prompt_too_large", message: "This is too long to send." };
  }
  if (/image/i.test(rejection))
    return { code: "image_rejected", message: "One of the pictures could not be sent." };
  return { code: "upstream_error", message: "Claude could not be reached." };
}
