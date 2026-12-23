import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";

import {
  DEFAULT_RULES,
  isCriterionType,
  reconcileSentences,
  splitSentences,
  type Backup,
  type Criterion,
  type CriterionSource,
  type CriterionType,
  type Sentence,
} from "./rubric";

export type Project = Tables<"projects">;
export type ProjectPatch = Omit<TablesUpdate<"projects">, "id" | "user_id" | "created_at">;

/* ---------- The save line ---------- */

export type SaveState = "saved" | "saving" | "error";
type Op = () => Promise<unknown>;

let pending = 0;
let failed: Op[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const snapshot = (): SaveState => (pending > 0 ? "saving" : failed.length ? "error" : "saved");

/** Runs one write to the account and reports it on the save line. A failed write is kept for "Try again". */
async function saveOp<T>(op: () => Promise<T>): Promise<T> {
  pending++;
  emit();
  try {
    return await op();
  } catch (error) {
    failed.push(op);
    throw error;
  } finally {
    pending--;
    emit();
  }
}

/** Fire-and-keep: the screen already shows the change, the save line reports the outcome. */
function background(op: Op) {
  saveOp(op).catch((error) => console.error("[save]", error));
}

export function retryFailedSaves() {
  const again = failed;
  failed = [];
  emit();
  again.forEach(background);
}

export function resetSaveState() {
  failed = [];
  emit();
}

export function useSaveState(): SaveState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => "saved",
  );
}

function check(result: { error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/* ---------- Reads ---------- */

const PAGE = 1000;

// After the first load the screen holds the newest copy: every change is written from here.
// Re-reading in the background could put an older copy over words that are still being saved.
const KEEP = {
  staleTime: Infinity,
  gcTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: async (): Promise<Project[]> => {
    const { data, error } = await supabase.from("projects").select("*").order("created_at").order("id");
    if (error) throw new Error(error.message);
    return data;
  },
  ...KEEP,
});

export const sentencesQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["sentences", projectId],
    queryFn: async (): Promise<Sentence[]> => {
      const out: Sentence[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from("sentences")
          .select("id, text, position")
          .eq("project_id", projectId)
          .order("position")
          .order("id")
          .range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        out.push(...data);
        if (data.length < PAGE) return out;
      }
    },
    ...KEEP,
  });

export const criteriaQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["criteria", projectId],
    queryFn: async (): Promise<Criterion[]> => {
      const out: Criterion[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from("criteria")
          .select("id, text, type, score, sentence_ids, sentence_text, why, where_to_check, source, created_at")
          .eq("project_id", projectId)
          .order("created_at")
          .order("id")
          .range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        for (const row of data) {
          out.push({
            ...row,
            type: isCriterionType(row.type) ? row.type : "Explicit",
            source: row.source === "typed" ? "typed" : "ai",
          });
        }
        if (data.length < PAGE) return out;
      }
    },
    ...KEEP,
  });

/* ---------- Writes ---------- */

export interface NewCriterion {
  text: string;
  type: CriterionType;
  score: number;
  sentence_ids: string[];
  sentence_text: string;
  why: string;
  where_to_check: string;
  source: CriterionSource;
}

export type CriterionPatch = Partial<Pick<Criterion, "text" | "type" | "score">>;

export function useGardenActions() {
  const qc = useQueryClient();
  return useMemo(() => {
    const setProjects = (fn: (list: Project[]) => Project[]) =>
      qc.setQueryData<Project[]>(projectsQuery.queryKey, (list) => fn(list ?? []));
    const setCriteria = (projectId: string, fn: (list: Criterion[]) => Criterion[]) =>
      qc.setQueryData<Criterion[]>(criteriaQuery(projectId).queryKey, (list) => fn(list ?? []));

    return {
      /** Creates an empty project with the starting rules. Resolves once it is in the account. */
      async createProject(name: string): Promise<Project> {
        const project = await saveOp(async () => {
          const { data, error } = await supabase
            .from("projects")
            .insert({ name, rules: DEFAULT_RULES })
            .select()
            .single();
          if (error) throw new Error(error.message);
          return data;
        }).catch((error: unknown) => {
          failed = failed.slice(0, -1); // the dialog reports this one itself
          emit();
          throw error;
        });
        setProjects((list) => [...list, project]);
        qc.setQueryData(sentencesQuery(project.id).queryKey, []);
        qc.setQueryData(criteriaQuery(project.id).queryKey, []);
        return project;
      },

      updateProject(id: string, patch: ProjectPatch) {
        setProjects((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
        background(async () => check(await supabase.from("projects").update(patch).eq("id", id)));
      },

      async deleteProject(id: string) {
        await saveOp(async () => check(await supabase.from("projects").delete().eq("id", id))).catch(
          (error: unknown) => {
            failed = failed.slice(0, -1);
            emit();
            throw error;
          },
        );
        setProjects((list) => list.filter((p) => p.id !== id));
        qc.removeQueries({ queryKey: sentencesQuery(id).queryKey });
        qc.removeQueries({ queryKey: criteriaQuery(id).queryKey });
      },

      /** Saves the prompt and re-splits it. Sentences whose wording did not change keep their criteria. */
      savePrompt(projectId: string, text: string) {
        const old = qc.getQueryData(sentencesQuery(projectId).queryKey) ?? [];
        const plan = reconcileSentences(old, splitSentences(text), () => crypto.randomUUID());
        setProjects((list) => list.map((p) => (p.id === projectId ? { ...p, prompt: text } : p)));
        qc.setQueryData(sentencesQuery(projectId).queryKey, plan.rows);
        background(async () => {
          check(await supabase.from("projects").update({ prompt: text }).eq("id", projectId));
          for (const ids of chunks(plan.removedIds, 100)) {
            check(await supabase.from("sentences").delete().in("id", ids));
          }
          for (const rows of chunks(plan.rows, 500)) {
            check(
              await supabase
                .from("sentences")
                .upsert(rows.map((r) => ({ ...r, project_id: projectId }))),
            );
          }
        });
      },

      addCriterion(projectId: string, input: NewCriterion): string {
        const id = crypto.randomUUID();
        const created_at = new Date().toISOString();
        setCriteria(projectId, (list) => [...list, { ...input, id, created_at }]);
        background(async () =>
          check(await supabase.from("criteria").insert({ ...input, id, created_at, project_id: projectId })),
        );
        return id;
      },

      updateCriterion(projectId: string, id: string, patch: CriterionPatch) {
        setCriteria(projectId, (list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
        background(async () => check(await supabase.from("criteria").update(patch).eq("id", id)));
      },

      removeCriterion(projectId: string, id: string) {
        setCriteria(projectId, (list) => list.filter((c) => c.id !== id));
        background(async () => check(await supabase.from("criteria").delete().eq("id", id)));
      },

      /** Opens a backup as a brand-new project. Nothing existing is touched. */
      async importBackup(backup: Backup): Promise<Project> {
        const projectId = crypto.randomUUID();
        const sentenceIds = backup.sentences.map(() => crypto.randomUUID());
        const project = await saveOp(async () => {
          const { data, error } = await supabase
            .from("projects")
            .insert({
              id: projectId,
              name: `${backup.name} (from backup)`.slice(0, 200),
              criterion_goal: backup.goal,
              score_min: backup.scoreRange.min,
              score_max: backup.scoreRange.max,
              negative_score_near: backup.scoreRange.negativeNear,
              negative_score_far: backup.scoreRange.negativeFar,
              rules: backup.houseRules,
              own_voice: backup.ownVoice,
              prompt: backup.prompt,
            })
            .select()
            .single();
          if (error) throw new Error(error.message);
          try {
            const sentences = backup.sentences.map((text, position) => ({
              id: sentenceIds[position] ?? crypto.randomUUID(),
              project_id: projectId,
              position,
              text,
            }));
            for (const rows of chunks(sentences, 500)) check(await supabase.from("sentences").insert(rows));
            const criteria = backup.criteria.map((c, i) => ({
              project_id: projectId,
              text: c.text,
              type: c.type,
              score: c.score,
              sentence_ids: c.sentences.map((n) => sentenceIds[n]).filter((v) => v !== undefined),
              sentence_text: c.sentenceText,
              why: c.why,
              where_to_check: c.whereToCheck,
              source: c.source,
              // Keep the saved order even when two were added in the same instant.
              created_at: Number.isNaN(Date.parse(c.addedAt))
                ? new Date(Date.now() + i).toISOString()
                : c.addedAt,
            }));
            for (const rows of chunks(criteria, 500)) check(await supabase.from("criteria").insert(rows));
          } catch (error) {
            await supabase.from("projects").delete().eq("id", projectId);
            throw error;
          }
          return data;
        }).catch((error: unknown) => {
          failed = failed.slice(0, -1);
          emit();
          throw error;
        });
        setProjects((list) => [...list, project]);
        return project;
      },
    };
  }, [qc]);
}

export type GardenActions = ReturnType<typeof useGardenActions>;
