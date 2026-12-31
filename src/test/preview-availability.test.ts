import { describe, expect, it, vi } from "vitest";
import { checkPreviewAvailability } from "../lib/workflows/preview-availability/check.server";

describe("public preview availability workflow", () => {
  it("checks only public URLs without sign-in details and returns no page content", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    expect(await checkPreviewAvailability(request)).toEqual({ available: true, pagesChecked: 2 });
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      "https://my-rubric-garden.lovable.app/",
      "https://my-rubric-garden.lovable.app/rg/index.html",
    ]);
    for (const [, options] of request.mock.calls) {
      expect(options).toEqual({
        method: "HEAD", credentials: "omit", redirect: "manual", cache: "no-store",
        signal: expect.any(AbortSignal),
      });
    }
  });

  it.each([302, 401, 404, 500])("fails rather than reporting HTTP %i as available", async (status) => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
    await expect(checkPreviewAvailability(request)).rejects.toThrow(`HTTP ${status}`);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("fails if the home page works but the garden page is missing", async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(checkPreviewAvailability(request)).rejects.toThrow("/rg/index.html: HTTP 404");
  });

  it("reports network failures instead of inventing a success", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("Request timed out"));
    await expect(checkPreviewAvailability(request)).rejects.toThrow("Request timed out");
  });
});