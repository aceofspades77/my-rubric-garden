import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_document",
  title: "Read a garden document",
  description:
    "Read one document saved in the owner's Rubric Garden, as the JSON text the garden saved, letter for letter. Take the name from list_documents.",
  inputSchema: {
    id: z
      .string()
      .regex(/^[A-Za-z0-9_.~:@+-]{1,200}$/)
      .describe("The document's name, as list_documents returns it."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId)
      return { content: [{ type: "text", text: "Not signed in." }], isError: true };
    const supabase = supabaseForUser(ctx);
    // the text goes as text, so what comes back is letter for letter what was saved
    const { data, error } = await supabase
      .from("garden_docs")
      .select("saved_at, data::text")
      .eq("user_id", userId)
      .eq("id", id)
      .limit(1);
    if (error)
      return {
        content: [{ type: "text", text: "The document could not be read." }],
        isError: true,
      };
    const row = data[0];
    if (!row)
      return {
        content: [{ type: "text", text: `There is no document named "${id}".` }],
        isError: true,
      };
    return {
      content: [{ type: "text", text: row.data }],
      structuredContent: { id, savedAt: row.saved_at, json: row.data },
    };
  },
});
