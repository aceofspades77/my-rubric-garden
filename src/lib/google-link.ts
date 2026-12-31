import { supabase } from "@/integrations/supabase/client";

/** How the small window at /connected tells the garden that it is done. */
export const CHANNEL = "garden-google";
export type Told = { ok: true; email: string } | { ok: false; code: string; message: string };

/** Asks /api/google as the signed-in person. */
export async function askGoogle<T>(body: object): Promise<T> {
  const send = async () => {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    if (!token) throw Object.assign(new Error("Sign in again"), { code: "session_expired" });
    return fetch("/api/google", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }).catch(() => {
      throw Object.assign(new Error("There is no connection to the app"), {
        code: "server_unavailable",
      });
    });
  };
  let res = await send();
  if (res.status === 401) {
    await supabase.auth.refreshSession();
    res = await send();
  }
  const said = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
  if (res.ok && said) return said as T;
  throw Object.assign(new Error(said?.message ?? `The app answered with ${res.status}`), {
    code: said?.code ?? "server_unavailable",
  });
}

/** Google's answer, once it is behind the # of /connected. */
export async function takeGoogleAnswer(hash: string): Promise<Told> {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const code = q.get("c");
  const state = q.get("s");
  if (q.get("e") === "access_denied")
    return { ok: false, code: "denied", message: "You did not allow it, so nothing was connected" };
  if (!code || !state)
    return { ok: false, code: "state", message: "Google sent no permission. Press Connect again" };
  try {
    const { email } = await askGoogle<{ email: string }>({ do: "finish", code, state });
    return { ok: true, email };
  } catch (e) {
    const { code: c, message } = e as { code?: string; message: string };
    return { ok: false, code: c ?? "server_unavailable", message };
  }
}

/** Opens Google's page in a small window. Has to be called straight from a click, or the browser blocks the window. */
export function connectGoogle(signal: AbortSignal): Promise<Told> {
  const box = window.open("", "garden-google", "popup,width=540,height=720");
  if (!box)
    return Promise.resolve({
      ok: false,
      code: "blocked",
      message: "Your browser blocked the Google window. Allow pop-ups for this site and try again",
    });
  return new Promise<Told>((done) => {
    const line = new BroadcastChannel(CHANNEL);
    const end = (t: Told) => {
      line.close();
      done(t);
    };
    line.onmessage = (e: MessageEvent<Told>) => end(e.data);
    signal.addEventListener("abort", () => end({ ok: false, code: "stopped", message: "" }), {
      once: true,
    });
    // whether that window is still open cannot be asked: Google's page cuts it off from this one
    askGoogle<{ url: string }>({ do: "start", origin: window.location.origin }).then(
      ({ url }) => box.location.replace(url),
      (e: Error & { code?: string }) => {
        box.close();
        end({ ok: false, code: e.code ?? "server_unavailable", message: e.message });
      },
    );
  });
}
