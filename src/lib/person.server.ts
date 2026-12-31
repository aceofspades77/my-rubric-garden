import type { z } from "zod";

import { backend, bearer, isOwnerToken, subjectOf } from "./owner.server";

/** Somebody on the list of people, with the token that proves it. */
export interface Person {
  id: string;
  token: string;
}
export type Role = "owner" | "guest";

/** A failure the page can act on. Its message is shown to the person. */
export class Refusal extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/** The address of the site as the browser names it, for the way back from a sign-in elsewhere. */
export function siteOf(origin: string): string {
  const u = URL.canParse(origin) ? new URL(origin) : null;
  if (!u || (u.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(u.hostname)))
    throw new Refusal("invalid_argument", "This address cannot be used");
  return u.origin;
}

const PATIENCE = 45_000;
async function rest(token: string, path: string, method: string, body?: object, prefer = "") {
  const { url, key } = backend();
  return fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(prefer ? { prefer } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(PATIENCE),
  });
}
const failed = () =>
  new Refusal("server_unavailable", "Your account did not answer. Try again", 503);

/**
 * Works on a table as the person, so the row rules decide. A POST with on_conflict in its query puts the row in the place of
 * the one with the same key, which needs the right to change rows. Without it, the row has to be new.
 */
export async function rows(
  who: Person,
  table: string,
  method: string,
  query = "",
  body?: object,
): Promise<Response> {
  const place = query.startsWith("on_conflict=") ? "resolution=merge-duplicates," : "";
  const prefer = method === "POST" ? `${place}return=minimal` : "";
  const res = await rest(who.token, `${table}${query ? `?${query}` : ""}`, method, body, prefer);
  if (!res.ok) throw failed();
  return res;
}
/** Calls a database function as the person. */
export async function callDb<T>(who: Person, name: string, input: object = {}): Promise<T> {
  const res = await rest(who.token, `rpc/${name}`, "POST", input);
  if (!res.ok) throw failed();
  return (await res.json()) as T;
}

/** Whoever may use the garden, checked by the database, or null. */
export async function personOf(token: string | null): Promise<Person | null> {
  const id = subjectOf(token);
  return token && id && (await isOwnerToken(token)) ? { id, token } : null;
}
/** The owner pays for themselves only and decides who comes in. Everybody else on the list is a guest. */
export async function roleOf(who: Person): Promise<Role | null> {
  const role = await callDb<string | null>(who, "garden_role");
  return role === "owner" || role === "guest" ? role : null;
}

/** A route that answers one question at a time, from people on the list only. */
export function answering<T extends z.ZodType>(
  asked: T,
  trouble: string,
  work: (who: Person, q: z.output<T>) => Promise<unknown>,
): (request: Request) => Promise<Response> {
  const say = (status: number, body: unknown) =>
    Response.json(body, { status, headers: { "cache-control": "no-store" } });
  return async (request) => {
    try {
      const who = await personOf(bearer(request));
      if (!who) return say(401, { code: "session_expired", message: "Sign in again" });
      const read = asked.safeParse(await request.json().catch(() => null));
      if (!read.success)
        return say(400, { code: "invalid_argument", message: "This request could not be read" });
      return say(200, await work(who, read.data));
    } catch (e) {
      if (e instanceof Refusal) return say(e.status, { code: e.code, message: e.message });
      return say(503, { code: "server_unavailable", message: trouble });
    }
  };
}
