import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { answerGoogle, backFromGoogle } from "@/lib/google-api.server";
import { docText, driveQuery, middle } from "@/lib/google.server";

import { fakeGoogle } from "./fake-google";

const tokenOf = (id: string) => `h.${btoa(JSON.stringify({ sub: id })).replace(/=+$/, "")}.s`;
const ANN = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const ann = tokenOf(ANN);
const bob = tokenOf(BOB);
let g: ReturnType<typeof fakeGoogle>;

async function ask(token: string, body: object) {
  const res = await answerGoogle(
    new Request("https://garden.test/api/google", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...((await res.json()) as Record<string, any>) } as Record<
    string,
    any
  >; // eslint-disable-line @typescript-eslint/no-explicit-any
}
const tool = (token: string, name: string, input: object) =>
  ask(token, { do: "tool", name, input });
const begin = async (token: string) =>
  (await ask(token, { do: "start", origin: "https://garden.test" }))["url"] as string;
const answerOf = (back: string) => {
  const to = backFromGoogle(new Request(back)).headers.get("location") ?? "";
  const q = new URLSearchParams(to.split("#")[1]);
  return { do: "finish", code: q.get("c"), state: q.get("s") };
};
const connect = async (token: string, account: string) =>
  ask(token, answerOf(g.agree(await begin(token), account)));

beforeEach(() => {
  g = fakeGoogle({ [ann]: ANN, [bob]: BOB });
  vi.stubGlobal("fetch", g.fetch);
  vi.stubEnv("SUPABASE_URL", "https://db.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public");
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-1");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret-1");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("connecting a Google account", () => {
  it("asks only for the files the app makes, and for a lasting permission", async () => {
    const q = new URL(await begin(ann)).searchParams;
    expect(q.get("scope")).toBe("openid email https://www.googleapis.com/auth/drive.file");
    expect(q.get("access_type")).toBe("offline");
    expect(q.get("redirect_uri")).toBe("https://garden.test/google");
    expect(q.get("state")).not.toContain(ANN);
  });
  it("goes on with the account somebody just signed in with", async () => {
    const { url } = (await ask(ann, {
      do: "start",
      origin: "https://garden.test",
      hint: "ann@gmail.test",
    })) as unknown as { url: string };
    const q = new URL(url).searchParams;
    expect(q.get("login_hint")).toBe("ann@gmail.test");
    expect(q.get("prompt")).toBe("consent");
    expect(new URL(await begin(ann)).searchParams.get("prompt")).toBe("consent select_account");
  });
  it("connects, says which account, and keeps the key sealed", async () => {
    expect(await connect(ann, "ann@gmail.test")).toMatchObject({ email: "ann@gmail.test" });
    expect(await ask(ann, { do: "status" })).toMatchObject({
      ready: true,
      email: "ann@gmail.test",
    });
    expect(await ask(bob, { do: "status" })).toMatchObject({ email: null });
    const kept = JSON.stringify([...g.links.values()]);
    for (const key of g.keys.keys()) expect(kept).not.toContain(key);
  });
  it("lets nobody finish what somebody else began, and no code twice", async () => {
    const back = answerOf(g.agree(await begin(ann), "ann@gmail.test"));
    expect(await ask(bob, back)).toMatchObject({ status: 400, code: "state" });
    expect(g.links.size).toBe(0);
    expect(await ask(ann, back)).toMatchObject({ status: 200 });
    expect(await ask(ann, back)).toMatchObject({ status: 400, code: "state" });
    expect(await ask(ann, { ...back, state: "made-up" })).toMatchObject({ code: "state" });
  });
  it("does not open a key that was moved to somebody else's row", async () => {
    await connect(ann, "ann@gmail.test");
    g.links.set(BOB, { ...g.links.get(ANN), user_id: BOB });
    expect(await ask(bob, { do: "status" })).toMatchObject({ email: null });
    const made = { title: "x", contentMimeType: "text/plain" };
    expect(await tool(bob, "create_file", made)).toMatchObject({ code: "google_again" });
  });
  it("says so when the box for Drive was not ticked", async () => {
    g.grant = "openid email";
    expect(await connect(ann, "ann@gmail.test")).toMatchObject({ code: "scope" });
    expect(g.links.size).toBe(0);
  });
  it("keeps strangers out, and works without a client as if there were no Google", async () => {
    const calls = g.calls.length;
    expect(
      await ask(tokenOf("33333333-3333-4333-8333-333333333333"), { do: "status" }),
    ).toMatchObject({ status: 401 });
    expect(g.calls.slice(calls).every((c) => c.includes("is_allowed_owner"))).toBe(true);
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect(await ask(ann, { do: "status" })).toMatchObject({ ready: false, email: null });
  });
  it("forgets the account and tells Google when it is disconnected", async () => {
    await connect(ann, "ann@gmail.test");
    await ask(ann, { do: "unlink" });
    expect(g.links.size + g.keys.size).toBe(0);
    expect(await tool(ann, "get_file_metadata", { fileId: "file_1_abcdef" })).toMatchObject({
      code: "google_none",
    });
  });
});

describe("the tools", () => {
  beforeEach(async () => {
    await connect(ann, "ann@gmail.test");
    await connect(bob, "bob@gmail.test");
  });
  it("makes files in the account of whoever asks", async () => {
    const folder = await tool(ann, "create_file", {
      title: "F",
      contentMimeType: "application/vnd.google-apps.folder",
    });
    const text = await tool(ann, "create_file", {
      title: "b.json",
      contentMimeType: "application/json",
      textContent: '{"a":"é"}',
      parentId: folder["id"],
    });
    expect(g.files.get(text["id"] as string)).toMatchObject({
      owner: "ann@gmail.test",
      text: '{"a":"é"}',
      parents: [folder["id"]],
    });
    expect(await tool(bob, "get_file_metadata", { fileId: text["id"] })).toMatchObject({
      code: "tool_error",
      message: "File not found (404)",
    });
    const found = await tool(ann, "search_files", { query: `parentId = '${folder["id"]}'` });
    expect(found["files"]).toMatchObject([{ title: "b.json" }]);
  });
  it("turns the page's search words into Drive's, but not what stands in quotes", () => {
    expect(driveQuery("title contains 'the title, parentId = 1 \\' x' and parentId = 'abc'")).toBe(
      "(name contains 'the title, parentId = 1 \\' x' and 'abc' in parents) and trashed = false",
    );
  });
  it("gets a new short key when the old one ran out, and asks to connect again when Google took it all back", async () => {
    const made = { title: "x", contentMimeType: "text/plain" };
    await tool(ann, "create_file", made);
    g.access.clear();
    expect(await tool(ann, "create_file", made)).toMatchObject({ status: 200 });
    g.access.clear();
    g.keys.clear();
    expect(await tool(ann, "create_file", made)).toMatchObject({ code: "google_again" });
  });
  it("tells a limit, a switched-off API and a lost connection apart", async () => {
    const at = { fileId: "file_1_abcdef" };
    const answer = (status: number, error: object) => () => Response.json({ error }, { status });
    const only = (f: () => Response) => (url: string) => (url.includes("/drive/") ? f() : null);
    g.fail = only(answer(429, { message: "x" }));
    expect((await tool(ann, "get_file_metadata", at))["message"]).toMatch(/quota.*429/);
    g.fail = only(answer(403, { errors: [{ reason: "accessNotConfigured" }] }));
    expect(await tool(ann, "get_file_metadata", at)).toMatchObject({ code: "google_off" });
    g.fail = (url) => (url.includes("/drive/") ? "drop" : null);
    expect(await tool(ann, "get_file_metadata", at)).toMatchObject({ code: "server_unavailable" });
  });
  it("hands out what Google's file window needs, to people with a connected account only", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "123456-abc.apps.googleusercontent.com");
    expect(await ask(ann, { do: "pick" })).toMatchObject({ code: "google_off" });
    vi.stubEnv("GOOGLE_PICKER_KEY", "picker-key");
    const kit = await ask(ann, { do: "pick" });
    expect(kit).toMatchObject({ key: "picker-key", app: "123456" });
    expect(g.access.get(kit["token"] as string)).toBe("ann@gmail.test");
    expect(await ask(ann, { do: "status" })).toMatchObject({ pick: true });
    await ask(ann, { do: "unlink" });
    expect(await ask(ann, { do: "pick" })).toMatchObject({ code: "google_none" });
    expect(await ask("h.e30.s", { do: "pick" })).toMatchObject({ status: 401 });
  });
  it("refuses tools and ids that do not exist", async () => {
    expect(await tool(ann, "constructor", {})).toMatchObject({ code: "invalid_argument" });
    expect(await tool(ann, "get_file_metadata", { fileId: "../../about" })).toMatchObject({
      code: "invalid_argument",
    });
  });
});

describe("the document with the prompt", () => {
  let id = "";
  const write = (prompt: string, more: object = {}) =>
    tool(ann, "write_prompt_doc", { documentId: id, title: "Dog park", prompt, ...more });
  beforeEach(async () => {
    await connect(ann, "ann@gmail.test");
    id = g.add({ owner: "ann@gmail.test", mimeType: "application/vnd.google-apps.document" }).id;
  });
  it("writes the prompt, and later only what changed", async () => {
    const one = await write("First line.\nSecond 🌷 line.");
    expect(g.files.get(id)?.text).toBe(docText("Dog park", "First line.\nSecond 🌷 line."));
    const two = await write("First line.\nSecond 🌻 line.", { wrote: one["wrote"] });
    expect(g.files.get(id)?.text).toBe(docText("Dog park", "First line.\nSecond 🌻 line."));
    expect(g.bodies.at(-1)).toContain('"text":"🌻"');
    const calls = g.calls.length;
    await write("First line.\nSecond 🌻 line.", { wrote: two["wrote"] });
    expect(g.calls.slice(calls).some((c) => c.includes(":batchUpdate"))).toBe(false);
  });
  it("never writes over what somebody typed, unless told to", async () => {
    const { wrote } = await write("Mine.");
    const f = g.files.get(id);
    if (f) f.text = f.text.replace("Mine.", "Mine. Theirs!");
    expect(await write("New.", { wrote })).toMatchObject({ changed: true });
    expect(f?.text).toContain("Theirs!");
    await write("New.", { wrote, over: true });
    expect(f?.text).toBe(docText("Dog park", "New."));
  });
  it("finds the middle for any two texts", () => {
    const bits = ["a", "b", "\n", "🌷", "🌻", "ab", ""];
    let seed = 7;
    const some = () => bits[(seed = (seed * 48271) % 2147483647) % bits.length] ?? "";
    for (let n = 0; n < 3000; n++) {
      const [was, now] = [0, 1].map(() => Array.from({ length: 6 }, some).join("") + "\n") as [
        string,
        string,
      ];
      const m = middle(was, now);
      expect(was.slice(0, m.from) + m.put + was.slice(m.from + m.cut)).toBe(now);
      expect(m.from + m.cut).toBeLessThan(was.length);
      expect((m.put as { isWellFormed?: () => boolean }).isWellFormed?.() ?? true).toBe(true);
    }
  });
});
