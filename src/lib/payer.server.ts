import { activeLink } from "./ai-links.server";
import { claudeToken } from "./claude-link.server";
import { OWN_KEY } from "./claude-model";
import { type Person, Refusal, type Role } from "./person.server";

/** Whose account an answer is paid from. site_key: the owner's own Claude API key from Lovable's Secrets. */
export type ClaudePayer =
  | { by: "lovable" }
  | { by: "site_key"; key: string }
  | { by: "anthropic_key"; key: string }
  | { by: "claude"; token: string };
export type Payer = ClaudePayer | { by: "openai_key"; key: string };

const siteKey = () => process.env[OWN_KEY]?.trim() || null;
export const hasSiteKey = () => siteKey() !== null;

/**
 * The account the person chose. Without one, the owner's questions go to the site's own key or to the Lovable credits.
 * A guest never reaches either of them, whatever the browser asks for.
 */
export async function payerFor(who: Person, role: Role, pay: "auto" | "lovable"): Promise<Payer> {
  if (pay === "lovable" && role === "owner") return { by: "lovable" };
  const link = pay === "auto" ? await activeLink(who) : null;
  if (link?.provider === "openai_key" || link?.provider === "anthropic_key")
    return { by: link.provider, key: link.secret as string };
  if (link) return { by: "claude", token: await claudeToken(who) };
  if (role !== "owner")
    throw new Refusal("no_ai", "Connect a Claude or OpenAI account first, under More", 409);
  const key = siteKey();
  return key ? { by: "site_key", key } : { by: "lovable" };
}
