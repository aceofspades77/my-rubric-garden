import { z } from "zod";

import { aiReady, listLinks, PROVIDERS, removeLink, saveKey, useLink } from "./ai-links.server";
import { claudeAppReady, finishClaude, startClaude, unlinkClaude } from "./claude-link.server";
import { answering, Refusal, roleOf, siteOf } from "./person.server";

const provider = z.enum(PROVIDERS);
const asked = z.discriminatedUnion("do", [
  z.object({ do: z.literal("list") }),
  z.object({
    do: z.literal("save"),
    provider: provider.exclude(["claude"]),
    key: z.string().max(400),
  }),
  z.object({ do: z.literal("use"), provider }),
  z.object({ do: z.literal("remove"), provider }),
  z.object({ do: z.literal("claude_start"), origin: z.string().max(300) }),
  z.object({
    do: z.literal("claude_finish"),
    code: z.string().max(4000),
    state: z.string().max(4000),
    iss: z.string().max(300),
  }),
]);

/** The person's own AI accounts. Keys come in here and never go out again. */
export const answerAi = answering(
  asked,
  "Your AI accounts could not be reached",
  async (who, q) => {
    if (q.do === "save") await saveKey(who, q.provider, q.key);
    if (q.do === "claude_start") return startClaude(who, siteOf(q.origin));
    if (q.do === "claude_finish") await finishClaude(who, q.code, q.state, q.iss);
    if (q.do === "use") {
      if (!(await listLinks(who)).some((l) => l.provider === q.provider))
        throw new Refusal("invalid_argument", "This account is not connected");
      await useLink(who, q.provider);
    }
    if (q.do === "remove")
      await (q.provider === "claude" ? unlinkClaude(who) : removeLink(who, q.provider));
    return {
      ready: aiReady(),
      claude: aiReady() && claudeAppReady(),
      role: await roleOf(who),
      links: await listLinks(who),
    };
  },
);
