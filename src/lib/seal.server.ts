/**
 * Keeps what only this server may read. secret: one of the app's secrets. The words in info stay as they are: changing them
 * would make everything unreadable that was sealed before.
 */
export const utf8 = new TextEncoder();
export function toB64url(bytes: Uint8Array): string {
  return toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function toB64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000)
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)));
  return btoa(parts.join(""));
}
export const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function sealingKey(secret: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", utf8.encode(secret), "HKDF", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: utf8.encode("garden google") },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
/** use: what it is for and whose it is. Something sealed for one use or person does not open for another. */
export async function seal(value: unknown, use: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(use) },
    await sealingKey(secret),
    utf8.encode(JSON.stringify(value)),
  );
  const all = new Uint8Array(12 + body.byteLength);
  all.set(iv);
  all.set(new Uint8Array(body), 12);
  return toB64url(all);
}
export async function unseal<T>(sealed: string, use: string, secret: string): Promise<T | null> {
  const key = await sealingKey(secret);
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
