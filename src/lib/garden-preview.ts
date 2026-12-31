import type { GardenHost } from "./garden-host";

/** Replace only the preview frame's storage, before the unchanged page runs. */
export function previewDocument(html: string): string {
  const bootstrap = `<base href="/rg/"><script>
for (const name of ['localStorage', 'sessionStorage']) {
  const values = new Map();
  const storage = { get length() { return values.size; }, key(i) { return [...values.keys()][i] ?? null; }, getItem(k) { return values.get(String(k)) ?? null; }, setItem(k, v) { values.set(String(k), String(v)); }, removeItem(k) { values.delete(String(k)); }, clear() { values.clear(); } };
  Object.defineProperty(window, name, { value: storage });
}
</script>`;
  return html.replace(/<head>/i, `<head>${bootstrap}`);
}

/** No network or persistent storage: every preview gets its own temporary documents. */
export function createPreviewHost(): GardenHost {
  const docs = new Map<string, { json: string; at: string }>();
  const locks = new Map<string, { holder: string; until: number; turn: number }>();
  let revision = Date.now();
  const unavailable = async (): Promise<never> => {
    throw Object.assign(new Error("This is a preview. Sign in to use AI, upload files, or connect accounts."), { code: "permission_denied" });
  };
  return {
    userId: "preview",
    claude: true,
    keyPlace: { editor: "/auth", name: "Sign in" },
    hasOwnKey: async () => false,
    ask: unavailable,
    get: async (id) => {
      const doc = docs.get(id);
      return doc ? { ...doc } : null;
    },
    set: async (id, json) => {
      const at = new Date(++revision).toISOString();
      docs.set(id, { json, at });
      return at;
    },
    remove: async (id) => { docs.delete(id); },
    list: async () => [...docs].map(([id, doc]) => ({ id, json: doc.json })),
    stamps: async (ids) => Object.fromEntries(ids.flatMap((id) => {
      const doc = docs.get(id);
      return doc ? [[id, doc.at]] : [];
    })),
    lock: async (id, holder, ms) => {
      const now = Date.now();
      const had = locks.get(id);
      if (had && had.until > now && had.holder !== holder)
        return { mine: false, left: had.until - now, turn: had.turn };
      const turn = (had?.turn ?? 0) + 1;
      const left = Math.min(600_000, Math.max(0, ms));
      locks.set(id, { holder, until: now + left, turn });
      return { mine: true, left, turn };
    },
    upload: unavailable,
    files: async () => [],
    drop: unavailable,
    signOut: async () => { window.location.assign("/auth"); },
  };
}