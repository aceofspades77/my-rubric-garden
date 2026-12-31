import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { answerAi } from "@/lib/ai-api.server";
import { answerQuestion } from "@/lib/ask-api.server";
import { eventLines } from "@/lib/event-lines";
import { backFromClaude } from "@/lib/google-api.server";

import { fakeGoogle } from "./fake-google";

const tokenOf = (id: string) => `h.${btoa(JSON.stringify({ sub: id })).replace(/=+$/, "")}.s`;
const ANN = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const ann = tokenOf(ANN);
const bob = tokenOf(BOB);
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let g: ReturnType<typeof fakeGoogle>;
let pushed: Any[];
let profiles: number;
let refresh: string;
let refreshed: number;
let revoked: Any[];
let lives: number;
let asked: Headers[];
let reply: () => Response;
let slow: number;

async function ask(token: string, body: object): Promise<Any> {
  const res = await answerAi(
    new Request("https://garden.test/api/ai", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...((await res.json()) as object) };
}
async function question(token: string): Promise<Any> {
  const res = await answerQuestion(
    new Request("https://garden.test/api/ask", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages: [{ role: "user", content: "Hello" }] }),
    }),
  );
  if (!res.ok || !res.body) return (await res.json()) as Any;
  let last: Any = {};
  for await (const e of eventLines<Any>(res.body)) last = e;
  return last;
}
const start = (token: string) => ask(token, { do: "claude_start", origin: "https://garden.test" });
/** Anthropic's page: the person approves and is sent back */
function approve(iss = "https://identity.anthropic.com/users"): Any {
  const back = new URL("https://garden.test/claude");
  back.search = new URLSearchParams({
    code: "code-1",
    state: pushed.at(-1)?.["state"],
    iss,
  }).toString();
  const to = backFromClaude(new Request(back)).headers.get("location") ?? "";
  const q = new URLSearchParams(to.split("#")[1]);
  expect(q.get("k")).toBe("claude");
  return { do: "claude_finish", code: q.get("c"), state: q.get("s"), iss: q.get("i") };
}
const connect = async (token: string) => {
  await start(token);
  return ask(token, approve());
};
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  g = fakeGoogle({ [ann]: ANN, [bob]: BOB });
  g.roles.set(BOB, "guest");
  pushed = [];
  revoked = [];
  asked = [];
  profiles = refreshed = lives = slow = 0;
  refresh = "";
  reply = () =>
    new Response(
      [
        { type: "message_start", message: { model: "claude-fable-5-2", usage: {} } },
        { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: {} },
        { type: "message_stop" },
      ]
        .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
        .join(""),
      { headers: { "content-type": "text/event-stream" } },
    );
  g.other = async (rq, body) => {
    const q = (
      body && rq.headers.get("content-type")?.includes("json") ? JSON.parse(body) : {}
    ) as Any;
    if (rq.url === "https://api.anthropic.com/v1/user_profiles")
      return Response.json({ id: `uprof_${++profiles}` });
    if (rq.url.startsWith("https://auth.claude.com/")) {
      expect(q).toMatchObject({ client_id: "clid_1", client_secret: "app-secret" });
      if (rq.url.endsWith("/par")) {
        pushed.push(q);
        return Response.json({ request_uri: "urn:x:1", expires_in: 600 }, { status: 201 });
      }
      if (rq.url.endsWith("/revoke")) {
        revoked.push(q);
        return Response.json({});
      }
      if (q["grant_type"] === "refresh_token") {
        refreshed++;
        if (slow) await new Promise((r) => setTimeout(r, slow));
        if (q["refresh_token"] !== refresh)
          return Response.json({ error: "invalid_grant" }, { status: 400 });
      } else
        expect(q).toMatchObject({ code: "code-1", redirect_uri: "https://garden.test/claude" });
      refresh = `claude-refresh-${++lives}`;
      return Response.json({
        connection_id: "conn_1",
        access_token: `claude-access-${lives}`,
        refresh_token: refresh,
        expires_in: 3600,
      });
    }
    if (rq.url.startsWith("https://api.anthropic.com/v1/messages")) {
      asked.push(rq.headers);
      return reply();
    }
    return null;
  };
  vi.stubGlobal("fetch", g.fetch);
  for (const [k, v] of Object.entries({
    SUPABASE_URL: "https://db.test",
    SUPABASE_PUBLISHABLE_KEY: "public",
    GARDEN_SEAL_KEY: "x".repeat(40),
    CLAUDE_APP_ID: "clid_1",
    CLAUDE_APP_SECRET: "app-secret",
    ANTHROPIC_API_KEY: "sk-ant-api03-of-the-site",
  }))
    vi.stubEnv(k, v);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("signing in with Claude", () => {
  it("sends the details from the server, and the browser only with a ticket", async () => {
    const { url } = await start(bob);
    expect(url).toBe(
      "https://auth.claude.com/oauth/authorize?client_id=clid_1&request_uri=urn%3Ax%3A1",
    );
    expect(pushed[0]).toMatchObject({
      response_type: "code",
      redirect_uri: "https://garden.test/claude",
      scope: "billing:attribution offline_access",
      connection_type: "organization_shared",
      connection_auth_target: "platform",
      user_profile_id: "uprof_1",
      code_challenge_method: "S256",
    });
    expect(JSON.stringify(pushed[0])).not.toContain(BOB);
    await start(bob);
    expect(pushed[1]).toMatchObject({ user_profile_id: "uprof_1" });
    expect((await ask(bob, { do: "list" }))["links"]).toEqual([]);
  });
  it("answers on the person's own account from then on, with nothing of the site's", async () => {
    expect(await connect(bob)).toMatchObject({
      status: 200,
      links: [{ provider: "claude", active: true }],
    });
    expect(await question(bob)).toMatchObject({ t: "end", paid: { by: "claude" } });
    expect(asked[0]?.get("authorization")).toBe("Bearer claude-access-1");
    expect(asked[0]?.get("x-api-key")).toBeNull();
    const kept = JSON.stringify([...g.ai.values()]);
    expect(kept).not.toContain("claude-access");
    expect(kept).not.toContain("claude-refresh");
  });
  it("lets nobody finish for somebody else, too late, or from another sender", async () => {
    await start(bob);
    expect(await ask(ann, approve())).toMatchObject({ status: 400, code: "state" });
    expect(await ask(bob, approve("https://evil.test"))).toMatchObject({ code: "state" });
    later(10 * 60_000 + 1000);
    expect(await ask(bob, approve())).toMatchObject({ code: "state" });
    expect(lives).toBe(0);
  });
  it("renews a token once, however many ask at the same time", async () => {
    await connect(bob);
    later(3600_000);
    slow = 60;
    const all = await Promise.all([question(bob), question(bob), question(bob)]);
    expect(all.map((a) => a["t"])).toEqual(["end", "end", "end"]);
    expect(refreshed).toBe(1);
    expect(asked.every((h) => h.get("authorization") === "Bearer claude-access-2")).toBe(true);
    later(3600_000);
    expect(await question(bob)).toMatchObject({ t: "end" });
    expect(refreshed).toBe(2);
  });
  it("sends a refresh token again only when Anthropic says that is safe", async () => {
    await connect(bob);
    const real = g.other;
    const trouble = async (what: () => Response | never) => {
      later(3600_000);
      let first = true;
      const before = refreshed;
      g.other = (rq, body) => {
        if (first && body.includes('"grant_type":"refresh_token"')) {
          first = false;
          refreshed++;
          return what();
        }
        return real?.(rq, body) ?? null;
      };
      const said = await question(bob);
      return { tries: refreshed - before, said: (said["t"] ?? said["code"]) as string };
    };
    // the answer was lost on the way, or their server broke: once more, right away
    expect(await trouble(() => new Response("", { status: 502 }))).toEqual({
      tries: 2,
      said: "end",
    });
    const lost = () => {
      throw new TypeError("network");
    };
    expect(await trouble(lost)).toEqual({ tries: 2, said: "end" });
    // no answer in time may still be running, and a refusal that names a time is no loss: not now
    const late = () => {
      throw new DOMException("late", "TimeoutError");
    };
    expect(await trouble(late)).toEqual({ tries: 1, said: "server_unavailable" });
    const busy = () =>
      Response.json({ type: "error" }, { status: 503, headers: { "retry-after": "5" } });
    expect(await trouble(busy)).toEqual({ tries: 1, said: "server_unavailable" });
  });
  it("does not lose the new token when saving it fails once", async () => {
    await connect(bob);
    later(3600_000);
    let failed = 0;
    g.fail = (url, method) =>
      method === "POST" && url.includes("/ai_links") && refreshed === 1 && !failed++
        ? Response.json({}, { status: 500 })
        : null;
    expect(await question(bob)).toMatchObject({ t: "end" });
    g.fail = null;
    later(3600_000);
    expect(await question(bob)).toMatchObject({ t: "end" });
    expect(failed).toBe(2); // the one that failed, and the one that went through
  });
  it("asks to link again when Anthropic ended it, and never pays another way", async () => {
    for (const who of [ann, bob]) {
      await connect(who);
      later(3600_000);
      refresh = "ended";
      expect(await question(who)).toMatchObject({ code: "claude_again" });
      expect(await question(who)).toMatchObject({ code: "claude_again" });
      expect((await ask(who, { do: "list" }))["links"]).toEqual([
        { provider: "claude", hint: "", active: true },
      ]);
    }
    expect(asked).toEqual([]);
  });
  it.each([
    [401, "", "claude_again"],
    [403, "user_profile_billing_not_authorized", "claude_again"],
    [403, "user_profile_not_billable", "claude_empty"],
    [402, "linked_organization_spend_limit_reached", "claude_empty"],
    [402, "linked_organization_billing_unavailable", "claude_empty"],
    [429, "", "rate_limited"],
  ])("answers %i %s with %s", async (status, error_code, ours) => {
    await connect(bob);
    reply = () =>
      Response.json(
        { type: "error", error: { type: "x", message: "m", details: { error_code } } },
        { status, headers: { "x-should-retry": "false" } },
      );
    expect(await question(bob)).toMatchObject({ t: "error", code: ours });
  });
  it("ends the link at Anthropic, and uses the same profile the next time", async () => {
    await connect(bob);
    expect((await ask(bob, { do: "remove", provider: "claude" }))["links"]).toEqual([]);
    expect(revoked).toMatchObject([{ connection_id: "conn_1" }]);
    expect(await question(bob)).toMatchObject({ code: "no_ai" });
    expect(await ask(bob, { do: "use", provider: "claude" })).toMatchObject({ status: 400 });
    await start(bob);
    expect(pushed.at(-1)).toMatchObject({ user_profile_id: "uprof_1" });
  });
  it("is offered only when the site has a Claude app", async () => {
    expect(await ask(bob, { do: "list" })).toMatchObject({ claude: true });
    vi.stubEnv("CLAUDE_APP_SECRET", "");
    expect(await ask(bob, { do: "list" })).toMatchObject({ claude: false });
    expect(await start(bob)).toMatchObject({ status: 503 });
  });
});
