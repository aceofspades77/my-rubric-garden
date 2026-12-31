import { supabase } from "@/integrations/supabase/client";

import type { AnswerEvent, Paid, Question, Source } from "./claude.server";
import { CLAUDE_MODEL, OWN_KEY } from "./claude-model";
import { eventLines } from "./event-lines";
import { FILES } from "./garden-files";
import { askGoogle, connectGoogle, type Told } from "./google-link";

/**
 * What the garden page may ask of this app. The page runs in a frame (public/rg) and was written for claude.ai;
 * public/rg/lovable-runtime.js turns these few calls into the services it expects there.
 * Everything here runs as the signed-in owner, and the database's own rules decide what that person may see.
 */
export interface GardenHost {
  userId: string;
  /** Can Claude be asked directly? */
  claude: boolean;
  /** How often, in milliseconds, the page looks for changes from another device. Left out: every 15 seconds. */
  every?: number;
  /** Where the owner's own Claude API key goes: the project in Lovable, and the name of the secret. */
  keyPlace: { editor: string; name: string };
  hasOwnKey(): Promise<boolean>;
  ask(
    q: PageQuestion,
    o: { signal: AbortSignal; onText: (piece: string) => void },
  ): Promise<PageAnswer>;
  get(id: string): Promise<{ json: string; at: string } | null>;
  set(id: string, json: string): Promise<string>;
  remove(id: string): Promise<void>;
  list(): Promise<{ id: string; json: string }[]>;
  /** When each of these documents was last saved. One that is missing does not exist. */
  stamps(ids: string[]): Promise<Record<string, string>>;
  /** Asks for a short lease, so that two devices do not save in the same second. left: milliseconds it still runs. */
  lock(
    id: string,
    holder: string,
    ms: number,
  ): Promise<{ mine: boolean; left: number; turn: number }>;
  upload(bytes: Uint8Array<ArrayBuffer>, type: string): Promise<string>;
  files(): Promise<{ id: string; size: number; type: string }[]>;
  drop(id: string): Promise<void>;
  signOut(): Promise<void>;
  /** The person's own Google account. ready: this site has a Google client. email: null while none is connected. */
  google: {
    status(): Promise<{ ready: boolean; email: string | null }>;
    /** Only straight from a click: it opens a window. */
    connect(signal: AbortSignal): Promise<Told>;
    disconnect(): Promise<void>;
    tool(name: string, input: object): Promise<unknown>;
  };
}
export type PageQuestion = Pick<
  Question,
  "messages" | "images" | "json" | "search" | "effort" | "pay"
>;
export interface PageAnswer {
  text: string;
  truncated: boolean;
  model: string;
  sources: Source[];
  paid: Paid;
}

declare global {
  interface Window {
    __garden?: GardenHost;
  }
}

const EDITOR = "https://lovable.dev/projects/f41b97b7-23d2-401d-ae28-3a215cf64708";
const PATIENCE = 30_000;

/** A failure with one of the codes the page knows what to do with. */
class GardenError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly paid?: Paid,
  ) {
    super(message);
  }
}

function failure(status: number, message: string, sqlCode = ""): GardenError {
  if (status === 429) return new GardenError("resource_exhausted", message);
  if (status === 413 || sqlCode === "23514" || sqlCode.startsWith("22"))
    return new GardenError("invalid_argument", message);
  if (status === 403 || sqlCode === "42501") return new GardenError("permission_denied", message);
  // no connection, an ended sign-in, a database that is just waking up: the page keeps the work and tries again
  return new GardenError("unavailable", message);
}

interface Reply<T> {
  data: T;
  error: { message: string; code?: string } | null;
  status: number;
}
async function done<T>(
  call: (signal: AbortSignal) => PromiseLike<Reply<T>>,
): Promise<NonNullable<T>> {
  let reply = await call(AbortSignal.timeout(PATIENCE));
  if (reply.error && reply.status === 401) {
    await supabase.auth.refreshSession();
    reply = await call(AbortSignal.timeout(PATIENCE));
  }
  if (reply.error) throw failure(reply.status, reply.error.message, reply.error.code);
  return reply.data as NonNullable<T>;
}

async function bearer(): Promise<string> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token) throw new GardenError("session_expired", "Sign in again.");
  return `Bearer ${token}`;
}

/** Shows the storage who is asking when the page puts a picture on screen: an <img> cannot send the sign-in itself. */
function lendToPictures(token: string | null): void {
  const secure = window.location.protocol === "https:";
  const framed = window.top !== window; // the preview inside Lovable's editor
  const flags = secure
    ? framed
      ? "; SameSite=None; Secure; Partitioned"
      : "; SameSite=Strict; Secure"
    : "; SameSite=Strict";
  document.cookie = `${FILES.cookie}=${token ?? ""}; Path=/_blob; Max-Age=${token ? 3600 : 0}${flags}`;
}

let following = false;
function followSession(): void {
  if (following) return;
  following = true;
  supabase.auth.onAuthStateChange((_event, session) =>
    lendToPictures(session?.access_token ?? null),
  );
}

export function createGardenHost(userId: string): GardenHost {
  followSession();
  const docs = () => supabase.from("garden_docs");
  const files = supabase.storage.from(FILES.bucket);
  const storageFailed = (e: {
    message: string;
    status?: number | undefined;
    statusCode?: string | undefined;
  }) => failure(e.status ?? Number(e.statusCode ?? 0), e.message);

  return {
    userId,
    claude: CLAUDE_MODEL !== null,
    keyPlace: { editor: EDITOR, name: OWN_KEY },

    async hasOwnKey() {
      const res = await fetch("/api/ask", { headers: { authorization: await bearer() } });
      return res.ok && ((await res.json()) as { ownKey?: boolean }).ownKey === true;
    },

    async ask(q, { signal, onText }) {
      let res: Response;
      try {
        res = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: await bearer() },
          body: JSON.stringify(q),
          signal,
        });
      } catch (e) {
        if (e instanceof GardenError) throw e;
        throw new GardenError("upstream_error", "There is no connection to the app.");
      }
      if (!res.ok || !res.body) {
        const said = (await res.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        throw new GardenError(
          said?.code ?? "upstream_error",
          said?.message ?? `The app answered with ${res.status}.`,
        );
      }
      let text = "";
      try {
        for await (const e of eventLines<AnswerEvent>(res.body)) {
          if (e.t === "text") {
            text += e.d;
            onText(e.d);
          } else if (e.t === "error") throw new GardenError(e.code, e.message, e.paid);
          else
            return {
              text,
              truncated: e.truncated,
              model: e.model,
              sources: e.sources,
              paid: e.paid,
            };
        }
      } catch (e) {
        if (e instanceof GardenError) throw e;
      }
      throw new GardenError("upstream_error", "The connection dropped part way.");
    },

    async get(id) {
      const rows = await done((s) =>
        docs().select("saved_at, data::text").eq("user_id", userId).eq("id", id).abortSignal(s),
      );
      const row = rows[0];
      return row ? { json: row.data, at: row.saved_at } : null;
    },
    // the text goes as text, so what comes back is letter for letter what was saved
    set: (id, json) =>
      done((s) => supabase.rpc("garden_put", { p_id: id, p_data: json }).abortSignal(s)),
    async remove(id) {
      await done((s) =>
        docs().delete().eq("user_id", userId).eq("id", id).select("id").abortSignal(s),
      );
    },
    async list() {
      const all: { id: string; json: string }[] = [];
      for (let from = 0; ; from += 200) {
        const rows = await done((s) =>
          docs()
            .select("id, data::text")
            .eq("user_id", userId)
            .order("id")
            .range(from, from + 199)
            .abortSignal(s),
        );
        all.push(...rows.map((r) => ({ id: r.id, json: r.data })));
        if (rows.length < 200) return all;
      }
    },
    async stamps(ids) {
      const rows = await done((s) =>
        docs().select("id, saved_at").eq("user_id", userId).in("id", ids).abortSignal(s),
      );
      return Object.fromEntries(rows.map((r) => [r.id, r.saved_at]));
    },
    async lock(id, holder, ms) {
      const r = await done((s) =>
        supabase.rpc("garden_lock", { p_id: id, p_holder: holder, p_ms: ms }).abortSignal(s),
      );
      const { mine, left, turn } = r as { mine: boolean; left: number; turn: number };
      return { mine, left, turn };
    },

    async upload(bytes, type) {
      if (!FILES.types.includes(type))
        throw new GardenError("unsupported_type", "Only pictures and short videos can be added.");
      if (bytes.byteLength > FILES.maxBytes)
        throw new GardenError("too_large", "This file is over 20 MB.");
      const id = crypto.randomUUID().replaceAll("-", "");
      const { error } = await files.upload(`${userId}/${id}`, new Blob([bytes], { type }), {
        contentType: type,
        cacheControl: "31536000",
      });
      if (error) {
        const e = storageFailed(error);
        throw e.code === "unavailable" ? new GardenError("store_unavailable", e.message) : e;
      }
      return id;
    },
    async files() {
      const { data, error } = await files.list(userId, { limit: 1000 });
      if (error) throw storageFailed(error);
      return data.map((f) => ({
        id: f.name,
        size: Number(f.metadata?.["size"] ?? 0),
        type: String(f.metadata?.["mimetype"] ?? ""),
      }));
    },
    async drop(id) {
      const { error } = await files.remove([`${userId}/${id}`]);
      if (error) throw storageFailed(error);
    },

    async signOut() {
      lendToPictures(null);
      await supabase.auth.signOut({ scope: "local" }); // this device only
      window.location.assign("/auth");
    },

    google: {
      status: () => askGoogle({ do: "status" }),
      connect: connectGoogle,
      async disconnect() {
        await askGoogle({ do: "unlink" });
      },
      tool: (name, input) => askGoogle({ do: "tool", name, input }),
    },
  };
}
