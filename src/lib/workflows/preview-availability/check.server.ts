const previewOrigin = "https://my-rubric-garden.lovable.app";

// Only public URLs are checked; never send a session or retain a page body.
export async function checkPreviewAvailability(request: typeof fetch = fetch) {
  const pages = ["/", "/rg/index.html"];
  for (const path of pages) {
    const response = await request(`${previewOrigin}${path}`, {
      method: "HEAD",
      credentials: "omit",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    await response.body?.cancel();
    if (response.status !== 200) {
      throw new Error(`Public preview check failed for ${path}: HTTP ${response.status}`);
    }
  }
  return { available: true, pagesChecked: pages.length };
}