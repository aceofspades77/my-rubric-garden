import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { answerAi } from "@/lib/ai-api.server";
import { activeLink } from "@/lib/ai-links.server";
import { answerPeople } from "@/lib/people.server";

import { fakeGoogle } from "./fake-google";

const tokenOf = (id: string) => `h.${btoa(JSON.stringify({ sub: id })).replace(/=+$/, "")}.s`;
const ANN = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const ann = tokenOf(ANN);
const bob = tokenOf(BOB);
const CLAUDE_KEY = "sk-ant-api03-good-key-of-bob-WXYZ";
const OPENAI_KEY = "sk-proj-good-key-of-bob-7890";
let g: ReturnType<typeof fakeGoogle>;

type Answer = (r: Request) => Promise<Response>;
async function ask(to: Answer, token: string, body: object): Promise<Record<string, any>> {
  // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await to(
    new Request("https://garden.test/api/x", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...((await res.json()) as object) };
}
const save = (token: string, provider: string, key: string) =>
  ask(answerAi, token, { do: "save", provider, key });

beforeEach(() => {
  g = fakeGoogle({ [ann]: ANN, [bob]: BOB });
  g.roles.set(BOB, "guest");
  g.other = (rq) => {
    const key = rq.headers.get("x-api-key") ?? rq.headers.get("authorization") ?? "";
    if (!rq.url.endsWith("/v1/models")) return null;
    return Response.json(
      {},
      { status: key.includes("good") ? 200 : key.includes("down") ? 500 : 401 },
    );
  };
  vi.stubGlobal("fetch", g.fetch);
  vi.stubEnv("SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public");
  vi.stubEnv("GARDEN_SEAL_KEY", "x".repeat(40));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the people the owner lets in", () => {
  it("lets the owner list, add and remove them", async () => {
    expect(await ask(answerPeople, ann, { do: "add", email: "  New@Example.test " })).toMatchObject(
      { status: 200 },
    );
    expect((await ask(answerPeople, ann, { do: "list" }))["people"]).toEqual([
      { email: "owner@example.test", role: "owner" },
      { email: "new@example.test", role: "guest" },
    ]);
    expect(await ask(answerPeople, ann, { do: "add", email: "new@example.test" })).toMatchObject({
      status: 200,
    });
    await ask(answerPeople, ann, { do: "remove", email: "new@example.test" });
    expect(g.people.size).toBe(1);
    expect(await ask(answerPeople, ann, { do: "add", email: "no address" })).toMatchObject({
      status: 400,
    });
  });
  it("refuses guests and strangers", async () => {
    for (const q of [
      { do: "list" },
      { do: "add", email: "a@b.test" },
      { do: "remove", email: "a@b.test" },
    ])
      expect(await ask(answerPeople, bob, q)).toMatchObject({ status: 403 });
    g.roles.delete(BOB);
    expect(await ask(answerPeople, bob, { do: "list" })).toMatchObject({ status: 401 });
    expect(await ask(answerAi, bob, { do: "list" })).toMatchObject({ status: 401 });
  });
});

describe("each person's own AI accounts", () => {
  it("keeps a key sealed, shows its last 4 letters, and makes it the one that answers", async () => {
    expect(await save(bob, "anthropic_key", ` ${CLAUDE_KEY}\n`)).toMatchObject({ status: 200 });
    expect(JSON.stringify([...g.ai.values()])).not.toContain("good-key");
    const list = await ask(answerAi, bob, { do: "list" });
    expect(list).toMatchObject({
      ready: true,
      links: [{ provider: "anthropic_key", hint: "WXYZ", active: true }],
    });
    expect(JSON.stringify(list)).not.toContain("good-key");
    expect(await activeLink({ id: BOB, token: bob })).toEqual({
      provider: "anthropic_key",
      secret: CLAUDE_KEY,
    });
    expect((await ask(answerAi, ann, { do: "list" }))["links"]).toEqual([]);
  });
  it("switches between two, and removes one", async () => {
    await save(bob, "anthropic_key", CLAUDE_KEY);
    await save(bob, "openai_key", OPENAI_KEY);
    expect((await activeLink({ id: BOB, token: bob }))?.provider).toBe("openai_key");
    await ask(answerAi, bob, { do: "use", provider: "anthropic_key" });
    expect((await activeLink({ id: BOB, token: bob }))?.provider).toBe("anthropic_key");
    await ask(answerAi, bob, { do: "remove", provider: "anthropic_key" });
    expect(await activeLink({ id: BOB, token: bob })).toBeNull();
    expect(await ask(answerAi, bob, { do: "use", provider: "claude" })).toMatchObject({
      status: 400,
    });
  });
  it("does not open a key in somebody else's row", async () => {
    await save(bob, "openai_key", OPENAI_KEY);
    g.ai.set(`${ANN} openai_key`, { ...g.ai.get(`${BOB} openai_key`), user_id: ANN });
    await expect(activeLink({ id: ANN, token: ann })).rejects.toMatchObject({ code: "bad_key" });
  });
  it("saves no key that is of the other company, refused, or could not be checked", async () => {
    expect(await save(bob, "openai_key", CLAUDE_KEY)).toMatchObject({ status: 400 });
    expect(await save(bob, "anthropic_key", OPENAI_KEY)).toMatchObject({ status: 400 });
    expect(await save(bob, "openai_key", "sk-proj-wrong-key-0000")).toMatchObject({
      code: "bad_key",
    });
    expect(await save(bob, "openai_key", "sk-proj-down-key-00000")).toMatchObject({
      code: "server_unavailable",
    });
    expect(g.ai.size).toBe(0);
  });
  it("offers nothing without the site's own sealing key", async () => {
    vi.stubEnv("GARDEN_SEAL_KEY", "short");
    expect(await ask(answerAi, bob, { do: "list" })).toMatchObject({ ready: false });
    expect(await save(bob, "openai_key", OPENAI_KEY)).toMatchObject({ status: 503 });
  });
});
