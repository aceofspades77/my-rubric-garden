import { openLink, putLink, removeLink, sealKeyOrThrow, useLink } from "./ai-links.server";
import { OWN_KEY } from "./claude-model";
import { callDb, type Person, Refusal } from "./person.server";
import { seal, toB64url, unseal, utf8 } from "./seal.server";

/**
 * Sign in with Claude, for people with an account in the Claude Console (Anthropic calls it Linked billing). They approve on
 * Anthropic's own page, and from then on Anthropic bills their organization for their questions, at most up to the cap they
 * set there. A claude.ai plan cannot be used this way, and Anthropic forbids other ways to use one.
 * https://platform.claude.com/docs/en/manage-claude/oauth-apps/linked-billing
 */
const AUTH = "https://auth.claude.com";
const ISSUER = "https://identity.anthropic.com/users";
const HINT = "Claude Console";
const PATIENCE = 30_000;

/** profile stands for this person at Anthropic and stays the same for good. The rest is there while the link holds. */
interface Kept {
  profile: string;
  connection?: string;
  access?: string;
  until?: number;
  refresh?: string;
}
interface Begun {
  u: string;
  r: string;
  v: string;
  e: number;
}

function app() {
  const id = process.env["CLAUDE_APP_ID"]?.trim();
  const secret = process.env["CLAUDE_APP_SECRET"]?.trim();
  const key = process.env[OWN_KEY]?.trim();
  return id && secret && key ? { id, secret, key } : null;
}
export const claudeAppReady = () => app() !== null;
function needApp() {
  const a = app();
  if (!a) throw new Refusal("ai_off", "Sign in with Claude is not set up on this site", 503);
  return a;
}
const unreachable = () =>
  new Refusal("server_unavailable", "Anthropic did not answer. Try again", 503);
const again = () =>
  new Refusal("claude_again", "Link your Claude organization again, under More", 409);
const kept = (who: Person) =>
  openLink<Kept>(who, "claude").catch((e) => {
    if (e instanceof Refusal && e.code === "bad_key") return null; // sealed with an older secret
    throw e;
  });

/** Asks auth.claude.com as this site's app. "lost": the connection broke. "late": no answer in time, so it may still come. */
async function atClaude(
  path: string,
  body: Record<string, string>,
): Promise<Response | "lost" | "late"> {
  const { id, secret } = needApp();
  return fetch(`${AUTH}/v1/oauth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, client_id: id, client_secret: secret }),
    redirect: "error",
    signal: AbortSignal.timeout(PATIENCE),
  }).catch((e: unknown) => ((e as Error | null)?.name === "TimeoutError" ? "late" : "lost"));
}
const answered = (r: Response | "lost" | "late") => (typeof r === "string" ? null : r);

async function profileFor(who: Person): Promise<string> {
  const had = await kept(who);
  if (had) return had.profile;
  const res = await fetch("https://api.anthropic.com/v1/user_profiles", {
    method: "POST",
    headers: {
      "x-api-key": needApp().key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({ name: "Rubric Garden user" }),
    signal: AbortSignal.timeout(PATIENCE),
  }).catch(() => null);
  const { id } = ((await res?.json().catch(() => null)) ?? {}) as { id?: string };
  if (!res?.ok || !id) {
    console.error("[claude link] profile", res?.status ?? "no answer");
    throw unreachable();
  }
  await putLink(who, "claude", { profile: id } satisfies Kept, "");
  return id;
}

/** The address of Anthropic's page where the person chooses their organization and approves. */
export async function startClaude(who: Person, origin: string): Promise<{ url: string }> {
  const { id } = needApp();
  const secret = sealKeyOrThrow();
  const profile = await profileFor(who);
  const verifier = toB64url(crypto.getRandomValues(new Uint8Array(48)));
  const begun: Begun = {
    u: who.id,
    r: `${origin}/claude`,
    v: verifier,
    e: Date.now() + 10 * 60_000,
  };
  const digest = await crypto.subtle.digest("SHA-256", utf8.encode(verifier));
  const sent = await atClaude("par", {
    response_type: "code",
    redirect_uri: begun.r,
    scope: "billing:attribution offline_access",
    connection_type: "organization_shared",
    connection_auth_target: "platform",
    user_profile_id: profile,
    state: await seal(begun, "claude state", secret),
    code_challenge: toB64url(new Uint8Array(digest)),
    code_challenge_method: "S256",
  });
  const res = answered(sent);
  const said = ((await res?.json().catch(() => null)) ?? {}) as {
    request_uri?: string;
    error?: string;
  };
  if (!res?.ok || !said.request_uri) {
    console.error("[claude link] start", res?.status ?? "no answer", said.error ?? "");
    throw unreachable();
  }
  const q = new URLSearchParams({ client_id: id, request_uri: said.request_uri });
  return { url: `${AUTH}/oauth/authorize?${q}` };
}

interface Tokens {
  connection_id?: string;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
}
/**
 * Anthropic's rules for asking again (Linked billing, "If a refresh fails"): a refresh token works once, and sending a used
 * one late ends the link. So once more, right away, only when the answer was lost or their server broke. A code may also be
 * sent once more when no answer came in time.
 */
async function tokens(form: Record<string, string>): Promise<Tokens> {
  let got = await atClaude("token", form);
  const again =
    got === "lost" ||
    (got === "late" && form["grant_type"] === "authorization_code") ||
    (typeof got !== "string" && got.status >= 500 && !got.headers.has("retry-after"));
  if (again) got = await atClaude("token", form);
  const res = answered(got);
  const t = ((await res?.json().catch(() => null)) ?? {}) as Tokens;
  if (res?.ok && t.access_token && t.refresh_token) return t;
  if (t.error === "invalid_grant") return { error: "invalid_grant" };
  console.error("[claude link] token", res?.status ?? "no answer", t.error ?? "");
  throw unreachable();
}
async function keep(who: Person, profile: string, connection: string, t: Tokens): Promise<void> {
  const save = () =>
    putLink(
      who,
      "claude",
      {
        profile,
        connection,
        access: t.access_token ?? "",
        refresh: t.refresh_token ?? "",
        until: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000,
      } satisfies Kept,
      HINT,
    );
  // the old token is used up by now, so a hiccup of the database must not lose the new one
  for (const wait of [300, 1500]) {
    try {
      return await save();
    } catch {
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  return save();
}

/** Back from Anthropic. Only the person who began can finish, so nobody pays for somebody else by a trick. */
export async function finishClaude(
  who: Person,
  code: string,
  state: string,
  iss: string,
): Promise<void> {
  const begun = await unseal<Begun>(state, "claude state", sealKeyOrThrow());
  if (!begun || begun.u !== who.id || iss !== ISSUER)
    throw new Refusal("state", "This was not begun here. Press the button again");
  if (begun.e < Date.now())
    throw new Refusal("state", "This took too long. Press the button again");
  const had = await kept(who);
  if (!had) throw new Refusal("state", "This was not begun here. Press the button again");
  const t = await tokens({
    grant_type: "authorization_code",
    code,
    redirect_uri: begun.r,
    code_verifier: begun.v,
  });
  if (t.error)
    throw new Refusal("state", "Anthropic's answer was no longer valid. Press the button again");
  await keep(who, had.profile, t.connection_id ?? "", t);
  await useLink(who, "claude");
}

/**
 * A token that pays from this person's organization. A refresh token works a single time, so whoever renews it first takes a
 * lease in the database, and everybody else waits for what they get.
 */
export async function claudeToken(who: Person): Promise<string> {
  const me = crypto.randomUUID();
  const lease = (ms: number) =>
    callDb<{ mine: boolean }>(who, "garden_lock", {
      p_id: "claude-refresh",
      p_holder: me,
      p_ms: ms,
    });
  for (const end = Date.now() + 50_000; ; ) {
    const had = await kept(who);
    if (!had?.refresh || !had.access) throw again();
    if ((had.until ?? 0) > Date.now()) return had.access;
    if ((await lease(90_000)).mine) {
      try {
        const now = await kept(who); // somebody may have renewed it just before
        if (now?.refresh && now.access && (now.until ?? 0) > Date.now()) return now.access;
        if (!now?.refresh) throw again();
        const t = await tokens({ grant_type: "refresh_token", refresh_token: now.refresh });
        if (t.error) {
          await putLink(who, "claude", { profile: now.profile } satisfies Kept, "");
          throw again();
        }
        await keep(who, now.profile, now.connection ?? "", t); // before the new token is used
        return t.access_token ?? "";
      } finally {
        await lease(1000).catch(() => null);
      }
    }
    if (Date.now() > end) throw unreachable();
    await new Promise((r) => setTimeout(r, 300));
  }
}

/** Ends the link at Anthropic too. Only the name that stands for the person there is kept, for the next time. */
export async function unlinkClaude(who: Person): Promise<void> {
  const had = await kept(who);
  if (!had) return removeLink(who, "claude");
  if (had.connection) {
    const res = answered(await atClaude("revoke", { connection_id: had.connection }));
    if (!res || res.status >= 500) throw unreachable();
  }
  await removeLink(who, "claude");
  await putLink(who, "claude", { profile: had.profile } satisfies Kept, "");
}
