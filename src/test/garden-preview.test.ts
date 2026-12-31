import { describe, expect, it } from "vitest";
import { createPreviewHost } from "../lib/garden-preview";

describe("public preview", () => {
  it("keeps edits in one preview only and resets in a new session", async () => {
    const first = createPreviewHost();
    const second = createPreviewHost();
    await first.set("project", '{"prompt":"My task"}');
    expect((await first.get("project"))?.json).toBe('{"prompt":"My task"}');
    expect(await second.get("project")).toBeNull();
    expect(await createPreviewHost().list()).toEqual([]);
    await first.remove("project");
    expect(await first.get("project")).toBeNull();
  });
  it("does not provide private accounts, AI spending, or file uploads", async () => {
    const host = createPreviewHost();
    expect(host.google).toBeUndefined();
    expect(host.ai).toBeUndefined();
    expect(host.people).toBeUndefined();
    await expect(host.ask({ messages: [], images: [], json: false, search: false, effort: "low", pay: "lovable" }, { signal: new AbortController().signal, onText: () => {} })).rejects.toThrow("This is a preview");
    await expect(host.upload(new Uint8Array(), "image/png")).rejects.toThrow("This is a preview");
    expect(await host.files()).toEqual([]);
  });
});