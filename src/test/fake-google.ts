/**
 * A stand-in for Google and for the table google_links, for tests only: accounts, Drive, Docs and Sheets as far as the
 * garden uses them, with Google's own refusals.
 */
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface File {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  owner: string;
  app: boolean;
  text: string;
  /** [key, value], as developer metadata of the whole Sheet */
  marks: [string, string][];
  tabs: { id: number; title: string; rows: number; cells: string[][] }[];
  rev: number;
  looks: Any[];
}
const reply = (status: number, body: unknown) => Response.json(body, { status });
const no = (code: number, message: string, status = "", reason = "") =>
  reply(code, { error: { code, message, status, errors: [{ reason }] } });
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "");

export function fakeGoogle(owners: Record<string, string>) {
  const g = {
    files: new Map<string, File>(),
    links: new Map<string, Any>(),
    /** person -> role. Somebody who is not in here is not on the list */
    roles: new Map<string, string>(Object.values(owners).map((id) => [id, "owner"])),
    people: new Map<string, string>([["owner@example.test", "owner"]]),
    /** `${person} ${provider}` -> row */
    ai: new Map<string, Any>(),
    locks: new Map<string, { holder: string; until: number }>(),
    /** answers for other hosts, such as Anthropic and OpenAI */
    other: null as
      | null
      | ((rq: Request, body: string) => Response | null | Promise<Response | null>),
    /** refresh token -> account */
    keys: new Map<string, string>(),
    access: new Map<string, string>(),
    codes: new Map<string, Any>(),
    calls: [] as string[],
    bodies: [] as string[],
    /** answers the next matching call with this instead */
    fail: null as null | ((url: string, method: string) => Response | null | "drop"),
    grant: "openid email https://www.googleapis.com/auth/drive.file",
    n: 0,
    /** Google's page: the person picks an account and agrees. -> the address Google sends them to */
    agree(url: string, account: string): string {
      const q = new URL(url).searchParams;
      const code = `code-${++g.n}`;
      g.codes.set(code, { account, r: q.get("redirect_uri"), ch: q.get("code_challenge") });
      return `${q.get("redirect_uri")}?state=${encodeURIComponent(q.get("state") ?? "")}&code=${code}&scope=x`;
    },
    add(f: Partial<File>): File {
      const id = f.id ?? `file_${++g.n}_abcdef`;
      const file: File = {
        id,
        name: "Untitled",
        mimeType: "text/plain",
        parents: ["root-of-drive"],
        owner: "",
        app: true,
        text: "",
        tabs: [],
        marks: [],
        rev: 1,
        looks: [],
        ...f,
      };
      if (file.mimeType.endsWith("spreadsheet") && !file.tabs.length)
        file.tabs = [{ id: 0, title: "Sheet1", rows: 1000, cells: [] }];
      if (file.mimeType.endsWith("document") && !file.text) file.text = "\n";
      g.files.set(id, file);
      return file;
    },
    fetch: handle as typeof fetch,
  };
  const person = (h: Headers) => owners[(h.get("authorization") ?? "").replace("Bearer ", "")];
  const show = (f: File) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    parents: f.parents,
    webViewLink: `https://drive.google.com/x/${f.id}`,
  });

  async function handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const rq = new Request(input, init);
    const u = new URL(rq.url);
    const body = rq.method === "GET" ? "" : await rq.text();
    const data = (): Any => (body ? (JSON.parse(body) as Any) : {});
    g.calls.push(`${rq.method} ${u.host}${decodeURIComponent(u.pathname)}`);
    g.bodies.push(body);
    const f = g.fail?.(rq.url, rq.method);
    if (f === "drop") throw new TypeError("network");
    if (f) return f;

    /* the app's own backend */
    const who = person(rq.headers);
    const role = who ? (g.roles.get(who) ?? null) : null;
    if (u.pathname === "/rest/v1/rpc/is_allowed_owner") return reply(200, role !== null);
    if (u.pathname === "/rest/v1/rpc/garden_role") return reply(200, role);
    if (u.pathname === "/rest/v1/rpc/garden_lock") {
      const q = data();
      const had = g.locks.get(`${who} ${q["p_id"]}`);
      if (had && had.holder !== q["p_holder"] && had.until > Date.now())
        return reply(200, { mine: false, left: had.until - Date.now(), turn: 1 });
      const until = Date.now() + Math.max(1000, q["p_ms"] as number);
      g.locks.set(`${who} ${q["p_id"]}`, { holder: q["p_holder"] as string, until });
      return reply(200, { mine: true, left: until - Date.now(), turn: 1 });
    }
    const merge = /merge-duplicates/.test(rq.headers.get("prefer") ?? "");
    if (u.pathname === "/rest/v1/garden_people") {
      if (role !== "owner") return rq.method === "GET" ? reply(200, []) : reply(403, {});
      if (rq.method === "GET")
        return reply(
          200,
          [...g.people].map(([email, r]) => ({ email, role: r })),
        );
      if (rq.method === "POST") {
        // putting a row in the place of another needs the right to change rows, which nobody has on this table
        if (merge) return reply(403, { code: "42501" });
        const { email } = data() as { email: string };
        if (g.people.has(email)) return reply(409, { code: "23505" });
        g.people.set(email, "guest");
        return new Response(null, { status: 201 });
      }
      const email = (u.searchParams.get("email") ?? "").replace("eq.", "");
      if (g.people.get(email) === "guest") g.people.delete(email);
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/rest/v1/rpc/ai_use") {
      const to = data()["p_provider"] as string;
      if (!g.ai.has(`${who} ${to}`)) return reply(200, false);
      for (const [k, v] of g.ai) if (k.startsWith(`${who} `)) v["active"] = k === `${who} ${to}`;
      return reply(200, true);
    }
    if (u.pathname === "/rest/v1/ai_links") {
      if (!role) return rq.method === "GET" ? reply(200, []) : reply(403, {});
      const one = u.searchParams.get("provider")?.replace("eq.", "");
      const mine = [...g.ai].filter(
        ([k, v]) => k.startsWith(`${who} `) && (!one || v["provider"] === one),
      );
      if (rq.method === "GET")
        return reply(
          200,
          mine.map(([, v]) => v),
        );
      if (rq.method === "DELETE") {
        for (const [k] of mine) g.ai.delete(k);
        return new Response(null, { status: 204 });
      }
      if (rq.method === "PATCH") {
        for (const [, v] of mine) Object.assign(v, data());
        return new Response(null, { status: 204 });
      }
      const row = data();
      if (row["user_id"] !== who) return reply(403, {});
      const k = `${who} ${row["provider"]}`;
      if (g.ai.has(k) && !merge) return reply(409, { code: "23505" });
      g.ai.set(k, { active: false, ...g.ai.get(k), ...row });
      return new Response(null, { status: 201 });
    }
    if (u.pathname === "/rest/v1/google_links") {
      if (!who || !role) return reply(200, []);
      if (rq.method === "POST") {
        if (data()["user_id"] !== who) return reply(403, {});
        if (g.links.has(who) && !merge) return reply(409, { code: "23505" });
        g.links.set(who, data());
        return new Response(null, { status: 201 });
      }
      if (u.searchParams.get("user_id") !== `eq.${who}`) return reply(200, []);
      const row = g.links.get(who);
      if (rq.method === "DELETE") {
        g.links.delete(who);
        return new Response(null, { status: 204 });
      }
      return reply(200, row ? [row] : []);
    }

    if (!u.host.endsWith("googleapis.com")) {
      const a = await g.other?.(
        new Request(rq.url, { method: rq.method, headers: rq.headers }),
        body,
      );
      if (a) return a;
    }

    /* accounts */
    if (u.host === "oauth2.googleapis.com") {
      const q = new URLSearchParams(body);
      if (u.pathname === "/revoke") {
        g.keys.delete(q.get("token") ?? "");
        return reply(200, {});
      }
      if (q.get("client_secret") !== "secret-1") return reply(401, { error: "invalid_client" });
      const give = (account: string) => {
        const t = `access-${++g.n}`;
        g.access.set(t, account);
        return { access_token: t, expires_in: 3600, scope: g.grant };
      };
      if (q.get("grant_type") === "refresh_token") {
        const account = g.keys.get(q.get("refresh_token") ?? "");
        return account ? reply(200, give(account)) : reply(400, { error: "invalid_grant" });
      }
      const c = g.codes.get(q.get("code") ?? "");
      g.codes.delete(q.get("code") ?? "");
      const d = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(q.get("code_verifier") ?? ""),
      );
      const ch = btoa(String.fromCharCode(...new Uint8Array(d)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      if (!c || c["r"] !== q.get("redirect_uri") || c["ch"] !== ch)
        return reply(400, { error: "invalid_grant" });
      const key = `refresh-${++g.n}`;
      g.keys.set(key, c["account"] as string);
      const id = `${b64({})}.${b64({ email: c["account"] })}.sig`;
      return reply(200, { ...give(c["account"] as string), refresh_token: key, id_token: id });
    }

    const me = g.access.get((rq.headers.get("authorization") ?? "").replace("Bearer ", ""));
    if (!me) return no(401, "Invalid Credentials", "UNAUTHENTICATED");
    // with drive.file, a file the app did not make does not exist
    const get = (id: string) => {
      const x = g.files.get(id);
      return x && x.owner === me && x.app ? x : null;
    };
    const missing = () => no(404, "Requested entity was not found.", "NOT_FOUND", "notFound");

    if (u.host === "www.googleapis.com") {
      const m = /^\/(upload\/)?drive\/v3\/files(?:\/([^/]+))?(\/export)?$/.exec(u.pathname);
      if (!m) return missing();
      if (rq.method === "POST") {
        let about: Any;
        let text = "";
        if (m[1]) {
          const edge = /boundary=(.+)$/.exec(rq.headers.get("content-type") ?? "")?.[1] ?? "?";
          const parts = body.split(`--${edge}`);
          about = JSON.parse(parts[1]?.split("\r\n\r\n")[1] ?? "") as Any;
          text = (parts[2] ?? "").split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, "");
        } else about = data();
        const parents = (about["parents"] as string[] | undefined) ?? ["root-of-drive"];
        if (parents[0] !== "root-of-drive" && !get(parents[0] ?? "")) return missing();
        return reply(200, show(g.add({ ...about, parents, owner: me, text })));
      }
      if (m[2]) {
        const x = get(m[2]);
        if (!x) return missing();
        if (m[3] || u.searchParams.get("alt")) return new Response(x.text);
        return reply(200, show(x));
      }
      const q = u.searchParams.get("q") ?? "";
      if (/\btitle\b|parentId/.test(q.replace(/'[^']*'/g, ""))) return no(400, "Invalid Value");
      const parent = /'([^']+)' in parents/.exec(q)?.[1];
      const word = /name contains '([^']+)'/.exec(q)?.[1]?.toLowerCase();
      const files = [...g.files.values()].filter(
        (x) =>
          x.owner === me &&
          x.app &&
          (!parent || x.parents.includes(parent)) &&
          (!word || x.name.toLowerCase().includes(word)),
      );
      return reply(200, { files: files.map(show) });
    }

    if (u.host === "docs.googleapis.com") {
      const [, id, go] = /documents\/([^/:]+)(:batchUpdate)?$/.exec(u.pathname) ?? [];
      const x = get(id ?? "");
      if (!x) return missing();
      if (!go) {
        let at = 1;
        const lines = x.text.match(/[^\n]*\n/g) ?? [];
        const content = lines.map((l) => ({
          endIndex: (at += l.length),
          paragraph: { elements: [{ textRun: { content: l } }] },
        }));
        return reply(200, {
          revisionId: `r${x.rev}`,
          body: { content: [{ endIndex: 1, sectionBreak: {} }, ...content] },
        });
      }
      const { requests, writeControl } = data() as { requests: Any[]; writeControl?: Any };
      if (writeControl && writeControl["requiredRevisionId"] !== `r${x.rev}`)
        return no(400, "The required revision ID does not match the latest revision.");
      let t = x.text;
      for (const r of requests) {
        const cut = r["deleteContentRange"]?.range as Any | undefined;
        const put = r["insertText"] as Any | undefined;
        const look = r["updateParagraphStyle"] as Any | undefined;
        if (cut) {
          if (cut["startIndex"] < 1 || cut["endIndex"] <= cut["startIndex"])
            return no(400, "The range should not be empty.");
          if (cut["endIndex"] - 1 > t.length - 1)
            return no(400, "The range cannot include the newline at the end of the segment.");
          t = t.slice(0, cut["startIndex"] - 1) + t.slice(cut["endIndex"] - 1);
        } else if (put) {
          const i = put["location"].index as number;
          if (i < 1 || i > t.length) return no(400, "Index must be inside a paragraph.");
          t = t.slice(0, i - 1) + (put["text"] as string) + t.slice(i - 1);
        } else if (look) {
          const { startIndex: a, endIndex: z } = look["range"] as Any;
          if (a < 1 || z <= a || z > t.length + 1)
            return no(400, `Index ${z} must be less than the end index of the segment.`);
          x.looks.push(look);
        }
      }
      x.text = t;
      x.rev++;
      return reply(200, {});
    }

    if (u.host === "sheets.googleapis.com") {
      const [, id, rest] = /spreadsheets\/([^/:]+)(.*)$/.exec(decodeURIComponent(u.pathname)) ?? [];
      const x = get(id ?? "");
      if (!x) return missing();
      if (!rest)
        return reply(200, {
          properties: { title: x.name },
          developerMetadata: x.marks.map(([metadataKey, metadataValue]) => ({
            metadataKey,
            metadataValue,
          })),
          sheets: x.tabs.map((t) => ({ properties: { sheetId: t.id, title: t.title } })),
        });
      if (rest === ":batchUpdate") {
        for (const r of data()["requests"] as Any[]) {
          const add = r["addSheet"]?.properties as Any | undefined;
          const set = r["updateSheetProperties"]?.properties as Any | undefined;
          const more = r["appendDimension"] as Any | undefined;
          const mark = r["createDeveloperMetadata"]?.developerMetadata as Any | undefined;
          if (mark) x.marks.push([mark["metadataKey"] as string, mark["metadataValue"] as string]);
          if (add) {
            if (x.tabs.some((t) => t.title === add["title"]))
              return no(400, `A sheet with the name "${add["title"]}" already exists.`);
            x.tabs.push({
              id: add["sheetId"] as number,
              title: add["title"] as string,
              rows: add["gridProperties"].rowCount as number,
              cells: [],
            });
          } else if (set?.["title"]) {
            const t = x.tabs.find((y) => y.id === set["sheetId"]);
            if (t) t.title = set["title"] as string;
          } else if (more) {
            const t = x.tabs.find((y) => y.id === more["sheetId"]);
            if (t) t.rows += more["length"] as number;
          }
        }
        return reply(200, {});
      }
      const [, title, from] = /^\/values\/'(.+)'(?:!([A-Z]+\d*):.*)?$/.exec(rest) ?? [];
      const t = x.tabs.find((y) => y.title === title?.replace(/''/g, "'"));
      if (!t) return no(400, `Unable to parse range: ${rest}`);
      if (rq.method === "GET")
        return reply(200, t.cells.length ? { values: t.cells.map((r) => [...r]) } : {});
      if (u.searchParams.get("valueInputOption") !== "USER_ENTERED")
        return no(400, "'valueInputOption' is required but not specified");
      const col = [...(/^[A-Z]+/.exec(from ?? "A")?.[0] ?? "A")].reduce(
        (a, c) => a * 26 + c.charCodeAt(0) - 64,
        0,
      );
      const values = data()["values"] as (string | number | null)[][];
      if (values.length > t.rows) return no(400, "Range exceeds grid limits.");
      values.forEach((r, i) =>
        r.forEach((v, j) => {
          const row = (t.cells[i] ??= []);
          while (row.length < col + j) row.push("");
          if (v !== null) row[col - 1 + j] = String(v).replace(/^'/, "");
        }),
      );
      return reply(200, {});
    }
    return missing();
  }
  return g;
}
