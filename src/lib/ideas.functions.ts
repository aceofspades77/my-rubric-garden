import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isAllowedEmail } from "./access";
import { generateIdeas, type IdeaResult } from "./ideas.server";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  sentenceIds: z.array(z.string().uuid()).min(1).max(12),
  count: z.number().int().min(1).max(15),
  focus: z.enum(["any", "Explicit", "Implicit", "Taste", "negative"]),
  avoid: z.array(z.string().max(2000)).max(80),
});

/** Asks the AI for candidate criteria. Runs as the signed-in owner, so row-level security applies. */
export const suggestIdeas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<IdeaResult> => {
    const email = context.claims["email"];
    if (!isAllowedEmail(typeof email === "string" ? email : null)) {
      return { ok: false, error: "This app is private. Sign in with the owner's address." };
    }
    const db = context.supabase;
    const [project, sentences, saved] = await Promise.all([
      db
        .from("projects")
        .select("prompt, rules, own_voice, score_min, score_max, negative_score_near, negative_score_far")
        .eq("id", data.projectId)
        .maybeSingle(),
      db
        .from("sentences")
        .select("id, text, position")
        .eq("project_id", data.projectId)
        .in("id", data.sentenceIds)
        .order("position"),
      db
        .from("criteria")
        .select("text")
        .eq("project_id", data.projectId)
        .overlaps("sentence_ids", data.sentenceIds)
        .order("created_at")
        .limit(300),
    ]);
    if (project.error || sentences.error || saved.error) {
      console.error("[ideas] could not read the project", project.error ?? sentences.error ?? saved.error);
      return { ok: false, error: "The project could not be read just now. Nothing you typed was lost. Try again." };
    }
    if (!project.data || !sentences.data.length) {
      return {
        ok: false,
        error: "That sentence is not saved yet. Wait for the save line to say Saved to your account, then ask again.",
      };
    }
    return generateIdeas({
      prompt: project.data.prompt,
      sentences: sentences.data.map((s) => s.text),
      rules: project.data.rules,
      ownVoice: project.data.own_voice,
      existing: saved.data.map((c) => c.text),
      avoid: data.avoid,
      count: data.count,
      focus: data.focus,
      range: {
        min: project.data.score_min,
        max: project.data.score_max,
        near: project.data.negative_score_near,
        far: project.data.negative_score_far,
      },
    });
  });
