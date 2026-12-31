import { supabase } from "@/integrations/supabase/client";

import type { KeyProvider, Provider } from "./ai-links.server";
import { chooseFiles, type Chosen, type PickKind } from "./google-picker";
import type { Role } from "./person.server";

/** Where a person's own accounts are connected: Google for their files, Claude for their answers. */
type Kind = "google" | "claude";
/** How the small window at /connected tells the garden that it is done. */
const channel = (kind: Kind) => `garden-${kind}`;
export type Told = { ok: true; email: string } | { ok: false; code: string; message: string };

const fault = (code: string, message: string) => Object.assign(new Error(message), { code });

/** Asks one of the app's routes as the signed-in person. */
async function askApi<T>(path: string, body: object): Promise<T> {
  const send = async () => {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    if (!token) throw fault("session_expired", "Sign in again");
    return fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }).catch(() => {
      throw fault("server_unavailable", "There is no connection to the app");
    });
  };
  let res = await send();
  if (res.status === 401) {
    await supabase.auth.refreshSession();
    res = await send();
  }
  const said = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
  if (res.ok && said) return said as T;
  throw fault(
    said?.code ?? "server_unavailable",
    said?.message ?? `The app answered with ${res.status}`,
  );
}
const google = <T>(body: object) => askApi<T>("/api/google", body);
const ai = (body: object) => askApi<AiAccounts>("/api/ai", body);
const people = async (body: object) =>
  (await askApi<{ people: { email: string; role: Role }[] }>("/api/people", body)).people;

const asTold = (e: unknown): Told => {
  const { code, message } = e as { code?: string; message: string };
  return { ok: false, code: code ?? "server_unavailable", message };
};

/** The answer of Google or Anthropic, once it is behind the # of /connected. */
export async function takeAnswer(hash: string): Promise<Told & { kind: Kind }> {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const kind: Kind = q.get("k") === "claude" ? "claude" : "google";
  const code = q.get("c");
  const state = q.get("s");
  const no = (c: string, message: string) => ({ kind, ok: false as const, code: c, message });
  if (q.get("e") === "access_denied")
    return no("denied", "You did not allow it, so nothing was connected");
  if (!code || !state) return no("state", "No permission came back. Press the button again");
  try {
    if (kind === "claude") {
      await ai({ do: "claude_finish", code, state, iss: q.get("i") ?? "" });
      return { kind, ok: true, email: "" };
    }
    const { email } = await google<{ email: string }>({ do: "finish", code, state });
    return { kind, ok: true, email };
  } catch (e) {
    return { ...asTold(e), kind };
  }
}
export function tellGarden(kind: Kind, told: Told): void {
  const line = new BroadcastChannel(channel(kind));
  line.postMessage(told);
  line.close();
}

/** Opens the other side's page in a small window. Only straight from a click, or the browser blocks the window. */
function connect(kind: Kind, signal: AbortSignal): Promise<Told> {
  const box = window.open("", `garden-${kind}`, "popup,width=540,height=720");
  if (!box)
    return Promise.resolve({
      ok: false,
      code: "blocked",
      message: "Your browser blocked the window. Allow pop-ups for this site and try again",
    });
  return new Promise<Told>((done) => {
    const line = new BroadcastChannel(channel(kind));
    const end = (t: Told) => {
      line.close();
      done(t);
    };
    line.onmessage = (e: MessageEvent<Told>) => end(e.data);
    signal.addEventListener("abort", () => end({ ok: false, code: "stopped", message: "" }), {
      once: true,
    });
    // whether that window is still open cannot be asked: the page in it cuts it off from this one
    const { origin } = window.location;
    askApi<{ url: string }>(
      `/api/${kind === "google" ? "google" : "ai"}`,
      kind === "google" ? { do: "start", origin } : { do: "claude_start", origin },
    ).then(
      ({ url }) => box.location.replace(url),
      (e: unknown) => {
        box.close();
        end(asTold(e));
      },
    );
  });
}

/* ---------- one press for signing in and connecting Google ---------- */
const AFTER = "garden-after-google";
const WHOLE = "garden-google-whole";
const take = (key: string) => {
  const had = sessionStorage.getItem(key) !== null;
  sessionStorage.removeItem(key);
  return had;
};
/** Called when somebody signs in with Google: the garden then asks for their files once, if it does not have them yet. */
export const markSignIn = () => sessionStorage.setItem(AFTER, "1");
/** That sign-in came to nothing. */
export const forgetSignIn = () => sessionStorage.removeItem(AFTER);
/** true: this tab is on its way to Google's page, so nothing else should start. Whatever goes wrong here, the garden opens. */
export async function connectAfterSignIn(email: string | undefined): Promise<boolean> {
  take(WHOLE); // left behind when somebody pressed Back on Google's page
  if (!take(AFTER)) return false;
  try {
    const now = await google<GoogleStatus>({ do: "status" });
    if (!now.ready || now.email) return false;
    const { url } = await google<{ url: string }>({
      do: "start",
      origin: window.location.origin,
      ...(email ? { hint: email } : {}),
    });
    sessionStorage.setItem(WHOLE, "1");
    // Back from there can bring this page as it was put away, still waiting: then it starts anew, and opens the garden
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) window.location.reload();
    });
    window.location.assign(url);
    return true;
  } catch {
    return false;
  }
}
/** Was this tab itself sent to Google, instead of a small window? Then the way goes on to the garden. */
export const cameWhole = () => take(WHOLE);

/* ---------- what the page may ask about the person's accounts ---------- */
interface GoogleStatus {
  ready: boolean;
  email: string | null;
  pick: boolean;
}
interface AiAccounts {
  ready: boolean;
  claude: boolean;
  role: Role;
  links: { provider: Provider; hint: string; active: boolean }[];
}
export interface AccountHost {
  /** The person's own Google account. ready: this site has a Google client. email: null while none is connected. */
  google: {
    status(): Promise<GoogleStatus>;
    /** Only straight from a click: it opens a window. */
    connect(signal: AbortSignal): Promise<Told>;
    disconnect(): Promise<void>;
    tool(name: string, input: object): Promise<unknown>;
    /** Google's own window for choosing files. None when the person closes it. */
    pick(kind: PickKind, many: boolean): Promise<Chosen[]>;
  };
  /** The accounts that can answer. Keys go in and never come out. */
  ai: {
    list(): Promise<AiAccounts>;
    saveKey(provider: KeyProvider, key: string): Promise<AiAccounts>;
    use(provider: Provider): Promise<AiAccounts>;
    remove(provider: Provider): Promise<AiAccounts>;
    /** Only straight from a click. */
    connectClaude(signal: AbortSignal): Promise<Told>;
  };
  /** Who may sign in. Only the owner gets an answer. */
  people: {
    list(): Promise<{ email: string; role: Role }[]>;
    add(email: string): Promise<{ email: string; role: Role }[]>;
    remove(email: string): Promise<{ email: string; role: Role }[]>;
  };
}
export const accountHost = (): AccountHost => ({
  google: {
    status: () => google({ do: "status" }),
    connect: (signal) => connect("google", signal),
    async disconnect() {
      await google({ do: "unlink" });
    },
    tool: (name, input) => google({ do: "tool", name, input }),
    pick: (kind, many) => chooseFiles(() => google({ do: "pick" }), kind, many),
  },
  ai: {
    list: () => ai({ do: "list" }),
    saveKey: (provider, key) => ai({ do: "save", provider, key }),
    use: (provider) => ai({ do: "use", provider }),
    remove: (provider) => ai({ do: "remove", provider }),
    connectClaude: (signal) => connect("claude", signal),
  },
  people: {
    list: () => people({ do: "list" }),
    add: (email) => people({ do: "add", email }),
    remove: (email) => people({ do: "remove", email }),
  },
});
