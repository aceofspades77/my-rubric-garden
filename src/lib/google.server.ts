import { z } from "zod";

import { backend, isOwnerToken, subjectOf } from "./owner.server";

/**
 * Each person's own Google account. The person agrees on Google's page; Google gives this server a lasting key for the
 * files this app makes in their Drive (scope drive.file) and for nothing else there. The key is sealed with a key made
 * from GOOGLE_CLIENT_SECRET and kept in google_links, under the row rules of the person it belongs to.
 * Neither keys nor what is in the files are ever written to the log or sent to the browser.
 */
const FILES_SCOPE = "https://www.googleapis.com/auth/drive.file";
const SCOPES = ["openid", "email", FILES_SCOPE].join(" ");
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const DOCS = "https://docs.googleapis.com/v1/documents";
const TOKEN = "https://oauth2.googleapis.com/token";
const PATIENCE = 45_000;
const MAX_FILE = 10_000_000;

/** A failure the page can act on. Its message is shown to the person. */
export class GoogleError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
const again = () =>
  new GoogleError("google_again", "Connect your Google account again, under More", 409);

function client() {
  const id = process.env["GOOGLE_CLIENT_ID"]?.trim();
  const secret = process.env["GOOGLE_CLIENT_SECRET"]?.trim();
  return id && secret ? { id, secret } : null;
}
function needClient() {
  const c = client();
  if (!c) throw new GoogleError("google_off", "Google is not set up on this site yet", 503);
  return c;
}

/* ---------- sealing ---------- */
const utf8 = new TextEncoder();
function toB64url(bytes: Uint8Array): string {
  return toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function toB64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000)
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)));
  return btoa(parts.join(""));
}
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function sealingKey(): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    utf8.encode(needClient().secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: utf8.encode("garden google") },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
/** use: what it is for and whose it is. Something sealed for one use or person does not open for another. */
export async function seal(value: unknown, use: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(use) },
    await sealingKey(),
    utf8.encode(JSON.stringify(value)),
  );
  const all = new Uint8Array(12 + body.byteLength);
  all.set(iv);
  all.set(new Uint8Array(body), 12);
  return toB64url(all);
}
export async function unseal<T>(sealed: string, use: string): Promise<T | null> {
  const key = await sealingKey();
  try {
    const all = fromB64url(sealed);
    const body = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: all.slice(0, 12), additionalData: utf8.encode(use) },
      key,
      all.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(body)) as T;
  } catch {
    return null;
  }
}

/* ---------- the row of the person ---------- */
interface Person {
  id: string;
  token: string;
}
/** Whoever may use the garden, checked by the database, or null. */
export async function personOf(token: string | null): Promise<Person | null> {
  const id = subjectOf(token);
  return token && id && (await isOwnerToken(token)) ? { id, token } : null;
}
async function links(who: Person, method: string, body?: object): Promise<Response> {
  const { url, key } = backend();
  const query = method === "POST" ? "on_conflict=user_id" : `user_id=eq.${who.id}`;
  const res = await fetch(`${url}/rest/v1/google_links?${query}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${who.token}`,
      "content-type": "application/json",
      ...(method === "POST" ? { prefer: "resolution=merge-duplicates,return=minimal" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(PATIENCE),
  });
  if (!res.ok)
    throw new GoogleError("server_unavailable", "Your account did not answer. Try again", 503);
  return res;
}
async function linkOf(who: Person): Promise<{ sealed: string; email: string } | null> {
  const rows = (await (await links(who, "GET")).json()) as { sealed: string; email: string }[];
  return rows[0] ?? null;
}
const useOf = (who: Person) => `link ${who.id}`;

/* ---------- connecting ---------- */
interface Begun {
  u: string;
  r: string;
  v: string;
  e: number;
}
const redirectOf = (origin: string) => {
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    throw new GoogleError("invalid_argument", "This address cannot be used");
  }
  if (u.protocol !== "https:" && u.hostname !== "127.0.0.1" && u.hostname !== "localhost")
    throw new GoogleError("invalid_argument", "This address cannot be used");
  return `${u.origin}/google`;
};

export async function status(who: Person): Promise<{ ready: boolean; email: string | null }> {
  if (!client()) return { ready: false, email: null };
  const link = await linkOf(who);
  // sealed with an older client secret: it cannot be used any more
  const good = link && (await unseal(link.sealed, useOf(who)));
  return { ready: true, email: good ? link.email || "your Google account" : null };
}

/** The address of Google's page where the person chooses an account and agrees. */
export async function start(who: Person, origin: string): Promise<{ url: string }> {
  const { id } = needClient();
  const verifier = toB64url(crypto.getRandomValues(new Uint8Array(32)));
  const redirect = redirectOf(origin);
  const begun: Begun = { u: who.id, r: redirect, v: verifier, e: Date.now() + 15 * 60_000 };
  const digest = await crypto.subtle.digest("SHA-256", utf8.encode(verifier));
  const q = new URLSearchParams({
    client_id: id,
    redirect_uri: redirect,
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    prompt: "consent select_account",
    state: await seal(begun, "state"),
    code_challenge: toB64url(new Uint8Array(digest)),
    code_challenge_method: "S256",
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` };
}

interface Tokens {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  id_token?: string;
  error?: string;
}
async function askForTokens(form: Record<string, string>): Promise<Tokens> {
  const { id, secret } = needClient();
  let res: Response;
  try {
    res = await fetch(TOKEN, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, ...form }),
      signal: AbortSignal.timeout(PATIENCE),
    });
  } catch {
    throw new GoogleError("server_unavailable", "Google did not answer. Try again", 503);
  }
  const t = (await res.json().catch(() => ({}))) as Tokens;
  if (res.ok) return t;
  if (t.error === "invalid_client" || t.error === "unauthorized_client")
    throw new GoogleError(
      "google_off",
      "Google does not accept this site's client id and secret. Check both in Secrets in Lovable",
      503,
    );
  if (t.error === "invalid_grant") throw again();
  throw new GoogleError("server_unavailable", "Google did not answer. Try again", 503);
}
const revoke = (token: string) =>
  fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

/**
 * Back from Google. The state has to be one that this same person began, so nobody can be led to connect their Google
 * account to somebody else's garden.
 */
export async function finish(who: Person, code: string, state: string): Promise<{ email: string }> {
  const begun = await unseal<Begun>(state, "state");
  if (!begun || begun.u !== who.id)
    throw new GoogleError("state", "This sign-in was not begun here. Press Connect again");
  if (begun.e < Date.now())
    throw new GoogleError("state", "This took too long. Press Connect again");
  let t: Tokens;
  try {
    t = await askForTokens({
      grant_type: "authorization_code",
      code,
      redirect_uri: begun.r,
      code_verifier: begun.v,
    });
  } catch (e) {
    // here it means that the code was used before or has run out
    if (e instanceof GoogleError && e.code === "google_again")
      throw new GoogleError("state", "Google's answer was no longer valid. Press Connect again");
    throw e;
  }
  if (!(t.scope ?? "").split(" ").includes(FILES_SCOPE)) {
    if (t.access_token) await revoke(t.access_token);
    throw new GoogleError(
      "scope",
      "The box for Google Drive files was not ticked, so nothing can be made there. Press Connect again and tick it",
    );
  }
  if (!t.refresh_token)
    throw new GoogleError("state", "Google gave no lasting permission. Press Connect again");
  const email = emailIn(t.id_token);
  await links(who, "POST", {
    user_id: who.id,
    sealed: await seal({ refresh: t.refresh_token }, useOf(who)),
    email,
    linked_at: new Date().toISOString(),
  });
  return { email: email || "your Google account" };
}
/** The token came straight from Google over a checked connection, so it is only read here. */
function emailIn(idToken: string | undefined): string {
  try {
    const part = fromB64url((idToken ?? "").split(".")[1] ?? "");
    const { email } = JSON.parse(new TextDecoder().decode(part)) as { email?: unknown };
    return typeof email === "string" ? email.slice(0, 320) : "";
  } catch {
    return "";
  }
}

export async function unlink(who: Person): Promise<void> {
  const link = await linkOf(who);
  if (!link) return;
  const kept = client() && (await unseal<{ refresh: string }>(link.sealed, useOf(who)));
  await links(who, "DELETE");
  fresh.delete(link.sealed);
  if (kept) await revoke(kept.refresh);
}

/* ---------- calling Google ---------- */
/** Short-lived keys, in this server's memory only, under the sealed text of the row they were made from. */
const fresh = new Map<string, { token: string; until: number }>();
async function accessFor(who: Person, renew: boolean): Promise<string> {
  needClient();
  const link = await linkOf(who);
  if (!link)
    throw new GoogleError("google_none", "Connect your Google account first, under More", 409);
  const had = fresh.get(link.sealed);
  if (had && !renew && had.until > Date.now()) return had.token;
  const kept = await unseal<{ refresh: string }>(link.sealed, useOf(who));
  if (!kept) throw again();
  const t = await askForTokens({ grant_type: "refresh_token", refresh_token: kept.refresh });
  if (!t.access_token) throw again();
  if (fresh.size > 200) fresh.clear();
  fresh.set(link.sealed, {
    token: t.access_token,
    until: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000,
  });
  return t.access_token;
}

interface GoogleFailure {
  error?: {
    message?: string;
    status?: string;
    errors?: { reason?: string }[];
    details?: { reason?: string }[];
  };
}
type Call = (url: string, init?: RequestInit) => Promise<Response>;
function caller(who: Person): Call {
  return async (url, init = {}) => {
    for (let go = 0; ; go++) {
      const token = await accessFor(who, go > 0);
      let res: Response;
      try {
        res = await fetch(url, {
          ...init,
          headers: {
            ...(init.headers as Record<string, string>),
            authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(PATIENCE),
        });
      } catch {
        throw new GoogleError("server_unavailable", "Google did not answer in time", 503);
      }
      if (res.ok) return res;
      if (res.status === 401 && go === 0) continue;
      throw await refusal(res);
    }
  };
}
async function refusal(res: Response): Promise<GoogleError> {
  const { error } = (await res.json().catch(() => ({}))) as GoogleFailure;
  const said = (error?.message ?? "").slice(0, 300);
  const why = [
    error?.status,
    ...(error?.errors ?? []).map((e) => e.reason),
    ...(error?.details ?? []).map((e) => e.reason),
  ].join(" ");
  if (res.status === 401) return again();
  if (/accessNotConfigured|SERVICE_DISABLED/.test(why))
    return new GoogleError(
      "google_off",
      "One of the Drive, Docs and Sheets APIs is not turned on in this site's Google Cloud project",
      503,
    );
  if (/storageQuota/i.test(why))
    return new GoogleError("tool_error", "Your Google Drive is full", 502);
  if (res.status === 429 || /rateLimit|RESOURCE_EXHAUSTED/i.test(why))
    return new GoogleError("tool_error", "Google's quota per minute is used up (429)", 502);
  if (res.status >= 500)
    return new GoogleError("server_unavailable", "Google did not answer in time", 503);
  if (res.status === 404) return new GoogleError("tool_error", "File not found (404)", 502);
  if (res.status === 403)
    return new GoogleError("tool_error", `No permission for this file (403). ${said}`.trim(), 502);
  return new GoogleError("tool_error", said || `Google answered with ${res.status}`, 502);
}

/* ---------- the tools ---------- */
const id = z.string().regex(/^[A-Za-z0-9_-]{5,200}$/);
const FOUND = "id,name,mimeType,size,modifiedTime,webViewLink,parents,owners(displayName)";
interface DriveFile {
  id: string;
  name?: string;
  mimeType?: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
  owners?: { displayName?: string }[];
}
/** A file in the form the page knows from claude.ai. */
const shown = (f: DriveFile) => ({
  id: f.id,
  title: f.name ?? "",
  mimeType: f.mimeType ?? "",
  fileSize: f.size ?? "",
  modifiedTime: f.modifiedTime ?? "",
  viewUrl: f.webViewLink ?? "",
  parentId: f.parents?.[0] ?? "",
  ownerName: f.owners?.[0]?.displayName ?? "",
});
/** The page says title and parentId, Drive says name and parents. What stands in quotes stays as it is. */
export function driveQuery(q: string): string {
  const said = q.replace(
    /\bparentId\s*=\s*('(?:\\.|[^'\\])*')|('(?:\\.|[^'\\])*')|\btitle\b/g,
    (all, parent?: string, text?: string) =>
      parent ? `${parent} in parents` : text ? text : all === "title" ? "name" : all,
  );
  return `(${said}) and trashed = false`;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** One tool: what it may be asked, and what it does. The input is checked before it runs. */
function tool<T extends z.ZodType>(
  input: T,
  run: (call: Call, i: z.output<T>) => Promise<unknown>,
) {
  return (call: Call, asked: unknown): Promise<unknown> => {
    const read = input.safeParse(asked);
    if (!read.success) throw new GoogleError("invalid_argument", "This request could not be read");
    return run(call, read.data);
  };
}
const tools: Record<string, ReturnType<typeof tool>> = {
  create_file: tool(
    z.object({
      title: z.string().min(1).max(400),
      contentMimeType: z.string().max(200),
      parentId: id.optional(),
      textContent: z.string().max(2_000_000).optional(),
    }),
    async (call, i) => {
      const about = {
        name: i.title,
        mimeType: i.contentMimeType,
        ...(i.parentId ? { parents: [i.parentId] } : {}),
      };
      const fields = `fields=${encodeURIComponent(FOUND)}`;
      if (i.textContent === undefined)
        return shown(
          (await (await call(`${DRIVE}?${fields}`, json("POST", about))).json()) as DriveFile,
        );
      const edge = `garden-${crypto.randomUUID()}`;
      const body = [
        `--${edge}`,
        "Content-Type: application/json; charset=UTF-8",
        "",
        JSON.stringify(about),
        `--${edge}`,
        `Content-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(i.contentMimeType) ? i.contentMimeType : "text/plain"}; charset=UTF-8`,
        "",
        i.textContent,
        `--${edge}--`,
        "",
      ].join("\r\n");
      const res = await call(`${UPLOAD}?uploadType=multipart&${fields}`, {
        method: "POST",
        headers: { "content-type": `multipart/related; boundary=${edge}` },
        body,
      });
      return shown((await res.json()) as DriveFile);
    },
  ),
  search_files: tool(
    z.object({
      query: z.string().min(1).max(2000),
      pageSize: z.number().int().min(1).max(100).optional(),
      pageToken: z.string().max(2000).optional(),
      orderBy: z.string().max(100).optional(),
    }),
    async (call, i) => {
      const q = new URLSearchParams({
        q: driveQuery(i.query),
        pageSize: String(i.pageSize ?? 50),
        fields: `nextPageToken,files(${FOUND})`,
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
        // Drive refuses an order for a search in the text of files
        ...(i.orderBy && !/\bfullText\b/.test(i.query) ? { orderBy: i.orderBy } : {}),
        ...(i.pageToken ? { pageToken: i.pageToken } : {}),
      });
      const r = (await (await call(`${DRIVE}?${q}`)).json()) as {
        files?: DriveFile[];
        nextPageToken?: string;
      };
      return { files: (r.files ?? []).map(shown), nextPageToken: r.nextPageToken ?? "" };
    },
  ),
  get_file_metadata: tool(z.object({ fileId: id }), async (call, i) => {
    const q = `fields=${encodeURIComponent(FOUND)}&supportsAllDrives=true`;
    return shown((await (await call(`${DRIVE}/${i.fileId}?${q}`)).json()) as DriveFile);
  }),
  download_file_content: tool(
    z.object({ fileId: id, exportMimeType: z.string().max(200).optional() }),
    async (call, i) => {
      const res = await call(
        i.exportMimeType
          ? `${DRIVE}/${i.fileId}/export?mimeType=${encodeURIComponent(i.exportMimeType)}`
          : `${DRIVE}/${i.fileId}?alt=media&supportsAllDrives=true`,
      );
      const large = () => new GoogleError("response_too_large", "This file is over 10 MB", 413);
      if (Number(res.headers.get("content-length") ?? 0) > MAX_FILE) throw large();
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength > MAX_FILE) throw large();
      const mimeType = i.exportMimeType ?? res.headers.get("content-type") ?? "";
      return { content: toB64(bytes), mimeType };
    },
  ),
  read_doc: tool(z.object({ documentId: id }), async (call, i) => {
    return (await call(`${DOCS}/${i.documentId}?includeTabsContent=true`)).json();
  }),
  get_spreadsheet: tool(
    z.object({ spreadsheetId: id, fields: z.array(z.string().max(200)).max(20).optional() }),
    async (call, i) => {
      const q = i.fields?.length ? `?fields=${encodeURIComponent(i.fields.join(","))}` : "";
      return (await call(`${SHEETS}/${i.spreadsheetId}${q}`)).json();
    },
  ),
  get_values: tool(
    z.object({ spreadsheetId: id, range: z.string().min(1).max(500) }),
    async (call, i) => {
      return (
        await call(`${SHEETS}/${i.spreadsheetId}/values/${encodeURIComponent(i.range)}`)
      ).json();
    },
  ),
  update_values: tool(
    z.object({
      spreadsheetId: id,
      range: z.string().min(1).max(500),
      values: z.array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]))),
    }),
    async (call, i) => {
      const at = `${SHEETS}/${i.spreadsheetId}/values/${encodeURIComponent(i.range)}`;
      return (
        await call(
          `${at}?valueInputOption=USER_ENTERED`,
          json("PUT", { range: i.range, majorDimension: "ROWS", values: i.values }),
        )
      ).json();
    },
  ),
  update_spreadsheet: tool(
    z.object({
      spreadsheetId: id,
      requests: z.array(z.record(z.string(), z.unknown())).min(1).max(500),
    }),
    async (call, i) => {
      return (
        await call(
          `${SHEETS}/${i.spreadsheetId}:batchUpdate`,
          json("POST", { requests: i.requests }),
        )
      ).json();
    },
  ),
  write_prompt_doc: tool(
    z.object({
      documentId: id,
      title: z.string().max(300),
      prompt: z.string().max(1_000_000),
      /** What this app wrote last time, as this tool named it. Left out for a new document. */
      wrote: z.string().max(100).optional(),
      /** Write even when somebody typed in the document. */
      over: z.boolean().optional(),
    }),
    writePromptDoc,
  ),
};

export async function useTool(who: Person, name: string, input: unknown): Promise<unknown> {
  const run = Object.hasOwn(tools, name) ? tools[name] : undefined;
  if (!run) throw new GoogleError("invalid_argument", "No such tool");
  return run(caller(who), input);
}

/* ---------- the document with the prompt ---------- */
const NOTE =
  "Rubric Garden keeps this document up to date with the project's prompt. Use comments for remarks: once somebody types in the text, the updates stop.";
/** Docs leaves these characters out, and every place in the text is counted, so they are taken out before. */
const plain = (s: string) =>
  s
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\ue000-\uf8ff]/g, "")
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "\ufffd");
export const docText = (title: string, prompt: string) =>
  `${plain(title).replace(/\s+/g, " ").trim() || "Project"}\n${NOTE}\nPrompt\n${plain(prompt).trimEnd()}\n`;

async function nameOf(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", utf8.encode(text));
  return toB64url(new Uint8Array(d)).slice(0, 24);
}
interface DocBody {
  revisionId?: string;
  body?: {
    content?: {
      endIndex?: number;
      sectionBreak?: object;
      paragraph?: { elements?: { textRun?: { content?: string } }[] };
    }[];
  };
}
const FIELDS =
  "revisionId,body(content(endIndex,sectionBreak,paragraph(elements(textRun(content),endIndex))))";

/** The middle that differs. Only that is written, so that comments on the rest stay where they are. */
export function middle(was: string, now: string): { from: number; cut: number; put: string } {
  let a = 0;
  const most = Math.min(was.length, now.length) - 1; // the last line break of a document cannot be taken out
  while (a < most && was[a] === now[a]) a++;
  let z = 1;
  while (z < Math.min(was.length, now.length) - a && was.at(-1 - z) === now.at(-1 - z)) z++;
  const low = (s: string, i: number) => /[\udc00-\udfff]/.test(s[i] ?? "");
  if (a > 0 && (low(was, a) || low(now, a))) a--; // never between the two halves of one character
  while (z > 1 && (low(was, was.length - z) || low(now, now.length - z))) z--;
  return { from: a, cut: was.length - z - a, put: now.slice(a, now.length - z) };
}

async function writePromptDoc(
  call: Call,
  i: {
    documentId: string;
    title: string;
    prompt: string;
    wrote?: string | undefined;
    over?: boolean | undefined;
  },
) {
  const url = `${DOCS}/${i.documentId}`;
  const doc = (await (await call(`${url}?fields=${encodeURIComponent(FIELDS)}`)).json()) as DocBody;
  const parts = doc.body?.content ?? [];
  const end = parts.at(-1)?.endIndex ?? 2;
  const was = parts
    .flatMap((p) => p.paragraph?.elements ?? [])
    .map((e) => e.textRun?.content ?? "")
    .join("");
  const now = docText(i.title, i.prompt);
  const wrote = await nameOf(now);
  if (was === now) return { wrote };
  const empty = !was.trim() && end <= 2;
  if (!empty && !i.over && (await nameOf(was)) !== i.wrote) return { changed: true };

  const requests: object[] = [];
  // a document of text only: a letter's place is its count from the start, plus one
  const same = !empty && end === was.length + 1;
  const d = same ? middle(was, now) : { from: 0, cut: empty ? 0 : end - 2, put: now.slice(0, -1) };
  if (d.cut > 0)
    requests.push({
      deleteContentRange: { range: { startIndex: d.from + 1, endIndex: d.from + 1 + d.cut } },
    });
  if (d.put) requests.push({ insertText: { location: { index: d.from + 1 }, text: d.put } });
  // the looks of the paragraphs that were touched, or of all of them
  const lines = now.split("\n");
  const until = d.from + d.put.length;
  let at = 0;
  let plainFrom = -1;
  for (const [n, line] of lines.slice(0, 3).entries()) {
    const range = { startIndex: at + 1, endIndex: at + line.length + 2 };
    if (at <= until && at + line.length >= d.from)
      requests.push({
        updateParagraphStyle: {
          range,
          paragraphStyle: { namedStyleType: ["TITLE", "NORMAL_TEXT", "HEADING_1"][n] },
          fields: "namedStyleType",
        },
      });
    at += line.length + 1;
    plainFrom = at;
  }
  if (until >= plainFrom)
    requests.push({
      updateParagraphStyle: {
        range: { startIndex: Math.max(plainFrom, d.from) + 1, endIndex: until + 2 },
        paragraphStyle: { namedStyleType: "NORMAL_TEXT" },
        fields: "namedStyleType",
      },
    });
  try {
    await call(
      `${url}:batchUpdate`,
      json("POST", {
        requests,
        // refused by Google when somebody typed in it since it was read above
        ...(doc.revisionId ? { writeControl: { requiredRevisionId: doc.revisionId } } : {}),
      }),
    );
  } catch (e) {
    if (e instanceof GoogleError && /revision/i.test(e.message)) return { later: true };
    throw e;
  }
  return { wrote };
}
