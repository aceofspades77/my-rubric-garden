import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

const MOST = 200;

export default defineTool({
  name: "list_documents",
  title: "List garden documents",
  description:
    "List the names of the documents saved in the owner's Rubric Garden and when each was last saved, in name order. Use get_document to read one.",
  inputSchema: {
    prefix: z
      .string()
      .max(200)
      .optional()
      .describe("Only documents whose name starts with this text."),
    after: z
      .string()
      .max(200)
      .optional()
      .describe("Continue after this document name, to read the next page."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MOST)
      .optional()
      .describe(`How many names to return, at most ${MOST}. Left out: ${MOST}.`),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ prefix, after, limit }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId)
      return { content: [{ type: "text", text: "Not signed in." }], isError: true };
    const supabase = supabaseForUser(ctx);
    const size = limit ?? MOST;
    let query = supabase
      .from("garden_docs")
      .select("id, saved_at")
      .eq("user_id", userId)
      .order("id")
      .limit(size);
    if (prefix) query = query.like("id", `${prefix.replace(/[\\%_]/g, "\\$&")}%`);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error)
      return {
        content: [{ type: "text", text: "The documents could not be read." }],
        isError: true,
      };
    const documents = data.map((row) => ({ id: row.id, savedAt: row.saved_at }));
    const last = documents[documents.length - 1];
    const next = documents.length === size && last ? last.id : null;
    return {
      content: [
        {
          type: "text",
          text: documents.length
            ? documents.map((d) => `${d.id}\t${d.savedAt}`).join("\n") +
              (next ? `\n(more: ask again with after="${next}")` : "")
            : "No documents.",
        },
      ],
      structuredContent: { documents, next },
    };
  },
});
