/**
 * The Claude model that answers in Rubric Garden. null switches direct answers off: the page then works by copy and paste.
 * On Lovable's AI gateway the same model is called "anthropic/" plus this name.
 */
export const CLAUDE_MODEL: string | null = "claude-fable-5-2";

/**
 * List price in dollars per token (search: per web search), for the running count on the page's More tab.
 * Lovable and Anthropic charge the same: https://ai.gateway.lovable.dev/v1/models, 2026-12-31.
 */
export const PRICE = {
  input: 8e-6,
  cacheWrite: 10e-6,
  cacheRead: 0.2e-6,
  output: 40e-6,
  search: 0.01,
};

/** The OpenAI model that answers people who bring an OpenAI key, and its list price: developers.openai.com, 2026-12-31. */
export const OPENAI_MODEL = "gpt-6.3-astra";
export const OPENAI_PRICE = {
  short: { input: 8e-6, cached: 0.4e-6, output: 40e-6 },
  /** For the whole question once it has more tokens than this. */
  longFrom: 272_000,
  long: { input: 16e-6, cached: 0.8e-6, output: 60e-6 },
  search: 0.01,
};

/** One Lovable credit on the Pro plan is worth $0.25. */
export const CREDITS_PER_DOLLAR = 4;

/** The name of the secret that holds the owner's own Claude API key, if there is one (Lovable: More, Secrets). */
export const OWN_KEY = "ANTHROPIC_API_KEY";
