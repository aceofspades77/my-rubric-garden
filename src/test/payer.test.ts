import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({ asked: 0 }));
vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...(await original<typeof import("@lovable.dev/ai-gateway")>()),
  streamMessage: async () => {
    gateway.asked++;
    return (async function* () {
      yield { type: "message_start", message: { model: "claude-fable-5-2", usage: {} } };
      yield { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: {} };
    })();
  },
}));

import { saveKey } from "@/lib/ai-links.server";
import { answerQuestion, howAsked } from "@/lib/ask-api.server";
import { eventLines } from "@/lib/event-lines";

import { fakeGoogle } from "./fake-google";

const tokenOf = (id: string) => `h.${btoa(JSON.stringify({ sub: id })).replace(/=+$/, "")}.s`;
const OWNER = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const owner = { id: OWNER, token: tokenOf(OWNER) };
const guest = { id: GUEST, token: tokenOf(GUEST) };
let g: ReturnType<typeof fakeGoogle>;
let asked: { host: string; key: string }[];
let answers: (host: string) => Response;

const events = (...list: object[]) =>
  new Response(list.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });
const good = (host: string) =>
  host.includes("openai")
    ? events({ type: "response.completed", response: { model: "gpt-6.3-astra", output: [] } })
    : new Response(
        [
          { type: "message_start", message: { model: "claude-fable-5-2", usage: {} } },
          { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: {} },
          { type: "message_stop" },
        ]
          .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
          .join(""),
        { headers: { "content-type": "text/event-stream" } },
      );

async function ask(who: { token: string }, pay = "auto") {
  const res = await answerQuestion(
    new Request("https://garden.test/api/ask", {
      method: "POST",
      headers: { authorization: `Bearer ${who.token}` },
      body: JSON.stringify({ messages: [{ role: "user", content: "Hello" }], pay }),
    }),
  );
  if (!res.ok) return (await res.json()) as Record<string, unknown>;
  let last: Record<string, unknown> = {};
  if (res.body) for await (const e of eventLines<Record<string, unknown>>(res.body)) last = e;
  return last;
}

beforeEach(() => {
  gateway.asked = 0;
  asked = [];
  answers = good;
  g = fakeGoogle({ [owner.token]: OWNER, [guest.token]: GUEST });
  g.roles.set(GUEST, "guest");
  g.other = (rq) => {
    if (rq.url.endsWith("/v1/models")) return Response.json({});
    const { host } = new URL(rq.url);
    const key = rq.headers.get("x-api-key") ?? rq.headers.get("authorization") ?? "";
    asked.push({ host, key: key.replace("Bearer ", "") });
    return answers(host);
  };
  vi.stubGlobal("fetch", g.fetch);
  vi.stubEnv("SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public");
  vi.stubEnv("GARDEN_SEAL_KEY", "x".repeat(40));
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-api03-of-the-site");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("who pays for an answer", () => {
  it("never lets a guest use the owner's money", async () => {
    expect(await ask(guest)).toMatchObject({ code: "no_ai" });
    expect(await ask(guest, "lovable")).toMatchObject({ code: "no_ai" });
    expect(asked.length + gateway.asked).toBe(0);
  });
  it("uses the guest's own key, and nothing else when that fails", async () => {
    await saveKey(guest, "anthropic_key", "sk-ant-api03-of-the-guest");
    expect(await ask(guest)).toMatchObject({ t: "end", paid: { by: "key" } });
    answers = () =>
      Response.json({ type: "error", error: { type: "authentication_error" } }, { status: 401 });
    expect(await ask(guest)).toMatchObject({ t: "error", code: "bad_key" });
    expect(await ask(guest, "lovable")).toMatchObject({ code: "no_ai" });
    expect(asked.map((a) => a.key)).toEqual(Array(2).fill("sk-ant-api03-of-the-guest"));
    expect(gateway.asked).toBe(0);
  });
  it("asks OpenAI for whoever chose it", async () => {
    await saveKey(guest, "openai_key", "sk-proj-of-the-guest");
    expect(await ask(guest)).toMatchObject({ t: "end", paid: { by: "openai" } });
    expect(asked).toEqual([{ host: "api.openai.com", key: "sk-proj-of-the-guest" }]);
  });
  it("answers the owner as before: the site's key, or the credits", async () => {
    expect(await ask(owner)).toMatchObject({ paid: { by: "key" } });
    expect(asked.at(-1)?.key).toBe("sk-ant-api03-of-the-site");
    expect(await ask(owner, "lovable")).toMatchObject({ paid: { by: "lovable" } });
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await ask(owner)).toMatchObject({ paid: { by: "lovable" } });
    expect(gateway.asked).toBe(2);
  });
  it("lets the owner's own account answer, and the credits when they say so", async () => {
    await saveKey(owner, "openai_key", "sk-proj-of-the-owner");
    expect(await ask(owner)).toMatchObject({ paid: { by: "openai" } });
    expect(await ask(owner, "lovable")).toMatchObject({ paid: { by: "lovable" } });
  });
  it("tells only the owner about the site's own key", async () => {
    const get = async (who: { token: string }) =>
      (
        await howAsked(
          new Request("https://garden.test/api/ask", {
            headers: { authorization: `Bearer ${who.token}` },
          }),
        )
      ).json();
    expect(await get(owner)).toEqual({ ownKey: true });
    expect(await get(guest)).toEqual({ ownKey: false });
  });
});
