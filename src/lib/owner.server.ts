/** The address and the public key of the backend, as the server knows them. */
export function backend() {
  const url = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("The backend is not connected.");
  return { url, key };
}

const looksLikeToken = (t: string) => /^[\w-]+\.[\w-]+\.[\w-]+$/.test(t);

/**
 * Does this sign-in belong to the one person who may use the app? The database checks the token and the address
 * (public.is_allowed_owner), so the rule stands in one place only.
 */
export async function isOwnerToken(token: string | null | undefined): Promise<boolean> {
  if (!token || !looksLikeToken(token)) return false;
  const { url, key } = backend();
  const res = await fetch(`${url}/rest/v1/rpc/is_allowed_owner`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: "{}",
  });
  return res.ok && (await res.json()) === true;
}

/** The person's id as written in a token. Only for building a path: whoever uses it must have the token checked. */
export function subjectOf(token: string | null | undefined): string | null {
  if (!token || !looksLikeToken(token)) return null;
  try {
    const part = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const sub = (JSON.parse(atob(part)) as { sub?: unknown }).sub;
    return typeof sub === "string" && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

export function bearer(request: Request): string | null {
  const h = request.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}
