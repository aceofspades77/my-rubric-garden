import { auth, defineMcp } from "@lovable.dev/mcp-js";

import getDocument from "./tools/get-document";
import listDocuments from "./tools/list-documents";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

/**
 * What an assistant outside the app may do, once the owner has approved it at /.lovable/oauth/consent.
 * It reads the garden's documents as that signed-in person: the same row rules as the garden decide.
 * Nothing here saves, deletes or asks Claude.
 */
export default defineMcp({
  name: "rubric-garden",
  title: "Rubric Garden",
  version: "0.1.0",
  instructions:
    "Read-only access to the documents the owner saved in Rubric Garden, a private workspace for writing grading rubrics. Use `list_documents` to see their names and `get_document` to read one as JSON text.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listDocuments, getDocument],
});
