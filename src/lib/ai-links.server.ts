import { callDb, type Person, Refusal, rows } from "./person.server";
import { seal, unseal } from "./seal.server";

/** The AI accounts a person can bring: their Claude Console account by signing in, or an API key. */
export const PROVIDERS = ["claude", "anthropic_key", "openai_key"] as const;
export type Provider = (typeof PROVIDERS)[number];
export type KeyProvider = Exclude<Provider, "claude">;
interface Row {
  provider: Provider;
  sealed: string;
  hint: string;
  active: boolean;
}

/** The site's own secret for sealing. Without it nobody can bring an account. */
const sealKey = () => {
  const k = process.env["GARDEN_SEAL_KEY"]?.trim() ?? "";
  return k.length >= 32 ? k : null;
};
export const aiReady = () => sealKey() !== null;
export function sealKeyOrThrow(): string {
  const k = sealKey();
  if (!k) throw new Refusal("ai_off", "This site cannot keep AI accounts yet", 503);
  return k;
}
const useOf = (who: Person, provider: Provider) => `ai ${who.id} ${provider}`;

const read = async (who: Person, query = "") =>
  (await (await rows(who, "ai_links", "GET", `user_id=eq.${who.id}${query}`)).json()) as Row[];

export async function listLinks(who: Person) {
  // a Claude row without a hint only remembers who somebody is at Anthropic, unless it is the one that should answer
  const all = (await read(who)).filter((r) => r.provider !== "claude" || r.hint || r.active);
  return all.map(({ provider, hint, active }) => ({ provider, hint, active }));
}

/** Keeps what belongs to an account, sealed. hint: what the person may see of it. */
export async function putLink(who: Person, provider: Provider, secret: unknown, hint: string) {
  await rows(who, "ai_links", "POST", "on_conflict=user_id,provider", {
    user_id: who.id,
    provider,
    sealed: await seal(secret, useOf(who, provider), sealKeyOrThrow()),
    hint,
    saved_at: new Date().toISOString(),
  });
}
/** What is kept for one account, or null when there is none. */
export async function openLink<T>(who: Person, provider: Provider): Promise<T | null> {
  const row = (await read(who, `&provider=eq.${provider}`))[0];
  return row ? open<T>(who, row) : null;
}
async function open<T>(who: Person, row: Row): Promise<T> {
  const secret = await unseal<T>(row.sealed, useOf(who, row.provider), sealKeyOrThrow());
  if (secret === null)
    throw new Refusal("bad_key", "Your AI account has to be connected again, under More", 409);
  return secret;
}

export async function useLink(who: Person, provider: Provider): Promise<void> {
  if (!(await callDb<boolean>(who, "ai_use", { p_provider: provider })))
    throw new Refusal("invalid_argument", "This account is not connected");
}
export async function removeLink(who: Person, provider: Provider): Promise<void> {
  await rows(who, "ai_links", "DELETE", `user_id=eq.${who.id}&provider=eq.${provider}`);
}

/** The account that answers for this person, if they brought one. */
export async function activeLink(
  who: Person,
): Promise<{ provider: Provider; secret: unknown } | null> {
  const row = (await read(who)).find((r) => r.active);
  return row ? { provider: row.provider, secret: await open(who, row) } : null;
}

const KINDS = {
  anthropic_key: {
    name: "Anthropic",
    looks: /^sk-ant-api[\w-]{10,300}$/,
    ask: (key: string) =>
      new Request("https://api.anthropic.com/v1/models", {
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      }),
  },
  openai_key: {
    name: "OpenAI",
    looks: /^sk-(?!ant-)[\w-]{10,300}$/,
    ask: (key: string) =>
      new Request("https://api.openai.com/v1/models", {
        headers: { authorization: `Bearer ${key}` },
      }),
  },
};
/** Asks the company whether the key is good, which costs nothing, then keeps it and lets it answer from now on. */
export async function saveKey(who: Person, provider: KeyProvider, typed: string): Promise<void> {
  sealKeyOrThrow();
  const key = typed.trim();
  const kind = KINDS[provider];
  if (!kind.looks.test(key))
    throw new Refusal("invalid_argument", `This does not look like an ${kind.name} API key`);
  const res = await fetch(kind.ask(key), { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (res?.status === 401 || res?.status === 403)
    throw new Refusal("bad_key", `${kind.name} did not accept this key`);
  if (!res?.ok)
    throw new Refusal(
      "server_unavailable",
      `${kind.name} could not be asked about this key. Try again`,
      503,
    );
  await putLink(who, provider, key, key.slice(-4));
  await useLink(who, provider);
}
