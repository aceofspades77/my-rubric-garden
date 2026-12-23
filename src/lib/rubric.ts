import { z } from "zod";

export const CRITERION_TYPES = ["Explicit", "Implicit", "Taste"] as const;
export type CriterionType = (typeof CRITERION_TYPES)[number];
export type CriterionSource = "ai" | "typed";

export const TYPE_HINTS: Record<CriterionType, string> = {
  Explicit: "said outright",
  Implicit: "expected anyway",
  Taste: "expert judgement",
};

export function isCriterionType(v: unknown): v is CriterionType {
  return typeof v === "string" && (CRITERION_TYPES as readonly string[]).includes(v);
}

export interface Sentence {
  id: string;
  text: string;
  position: number;
}

export interface Criterion {
  id: string;
  text: string;
  type: CriterionType;
  score: number;
  sentence_ids: string[];
  sentence_text: string;
  why: string;
  where_to_check: string;
  source: CriterionSource;
  created_at: string;
}

export interface ProjectSettings {
  name: string;
  criterion_goal: number;
  score_min: number;
  score_max: number;
  negative_score_near: number;
  negative_score_far: number;
  rules: string;
  own_voice: string;
  prompt: string;
}

export const DEFAULT_GOAL = 500;

export const DEFAULT_RULES = [
  "One check per criterion.",
  "Write what is present, not how to score it.",
  "No judgement words such as correct, proper, appropriate, reasonable, adequate, roughly.",
  "No semicolons.",
  "Plain ASCII only.",
  "Keep a criterion under 45 words.",
  "A negative criterion names one small failure as being present.",
].join("\n");

/* ---------- Sentences ---------- */

const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|sr|jr|st|no|fig|approx|inc|ltd|co)\.$/i;
const LIST_MARKER = /^(?:\d{1,3}|[a-zA-Z])[.)]$|^[-*•#>]+$/;

/** Splits prompt text into sentences, in order. Each line break also ends a sentence. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!/[A-Za-z0-9]/.test(line)) continue;
    let buf = "";
    for (const part of line.split(/(?<=[.!?]["')\]]*)\s+/)) {
      buf = buf ? `${buf} ${part}` : part;
      if (LIST_MARKER.test(buf) || ABBREVIATION.test(buf)) continue;
      out.push(buf);
      buf = "";
    }
    if (buf) out.push(buf);
  }
  return out;
}

/**
 * Matches re-split sentences to the saved ones. A sentence whose wording did not
 * change keeps its id, so the criteria saved for it stay attached.
 */
export function reconcileSentences(
  old: Sentence[],
  next: string[],
  newId: () => string,
): { rows: Sentence[]; removedIds: string[] } {
  const pool = new Map<string, string[]>();
  for (const s of [...old].sort((a, b) => a.position - b.position)) {
    const list = pool.get(s.text);
    if (list) list.push(s.id);
    else pool.set(s.text, [s.id]);
  }
  const rows: Sentence[] = next.map((text, position) => {
    const reused = pool.get(text)?.shift();
    return { id: reused ?? newId(), text, position };
  });
  const kept = new Set(rows.map((r) => r.id));
  return { rows, removedIds: old.filter((s) => !kept.has(s.id)).map((s) => s.id) };
}

/* ---------- Heads-ups ---------- */

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function headsUps(text: string): string[] {
  const out: string[] = [];
  const lower = text.toLowerCase();
  const words = countWords(text);
  if (/\b(?:correct|proper|appropriate|reasonable|adequate|roughly)\b/.test(lower)) {
    out.push("judgement word");
  }
  if (["pass if", "fail if", "full credit", "deduct"].some((p) => lower.includes(p))) {
    out.push("tells the grader how to score");
  }
  if (/\band\b/.test(lower) && words > 9) out.push("'and' may be joining 2 checks");
  if (text.includes(";")) out.push("semicolon");
  if (words > 45) out.push("long criterion");
  // eslint-disable-next-line no-control-regex
  if (/[^\x00-\x7F]/.test(text)) out.push("non-ASCII character");
  return out;
}

function wordSet(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[a-z0-9']+/g) ?? []);
}

/** True when two criteria share most of their words. */
export function readsAlike(a: string, b: string): boolean {
  const wa = wordSet(a);
  const wb = wordSet(b);
  if (wa.size < 3 || wb.size < 3) return false;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.max(wa.size, wb.size) >= 0.6;
}

/** For each text, the index of the first other text it reads a lot like, or null. */
export function findRepeats(texts: string[]): (number | null)[] {
  const sets = texts.map(wordSet);
  return sets.map((wa, i) => {
    if (wa.size < 3) return null;
    for (let j = 0; j < sets.length; j++) {
      const wb = sets[j];
      if (j === i || !wb || wb.size < 3) continue;
      let shared = 0;
      for (const w of wa) if (wb.has(w)) shared++;
      if (shared / Math.max(wa.size, wb.size) >= 0.6) return j;
    }
    return null;
  });
}

/* ---------- Order and numbers ---------- */

export type OrderMode = "prompt" | "added" | "type";

export function orderCriteria(
  criteria: Criterion[],
  sentences: Sentence[],
  mode: OrderMode,
): Criterion[] {
  const byAdded = [...criteria].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id),
  );
  if (mode === "added") return byAdded;
  if (mode === "type") {
    return CRITERION_TYPES.flatMap((t) => byAdded.filter((c) => c.type === t));
  }
  const pos = new Map(sentences.map((s) => [s.id, s.position]));
  const place = (c: Criterion) => {
    const found = c.sentence_ids.map((id) => pos.get(id)).filter((p) => p !== undefined);
    return found.length ? Math.min(...found) : Number.MAX_SAFE_INTEGER;
  };
  const keyed = byAdded.map((c, i) => ({ c, i, p: place(c) }));
  keyed.sort((a, b) => a.p - b.p || a.i - b.i);
  return keyed.map((k) => k.c);
}

export interface RubricStats {
  total: number;
  byType: Record<CriterionType, number>;
  negative: number;
  points: number;
  covered: number;
  sentences: number;
}

export function rubricStats(criteria: Criterion[], sentences: Sentence[]): RubricStats {
  const byType: Record<CriterionType, number> = { Explicit: 0, Implicit: 0, Taste: 0 };
  const used = new Set<string>();
  let negative = 0;
  let points = 0;
  for (const c of criteria) {
    byType[c.type]++;
    if (c.score < 0) negative++;
    else points += c.score;
    for (const id of c.sentence_ids) used.add(id);
  }
  return {
    total: criteria.length,
    byType,
    negative,
    points,
    covered: sentences.filter((s) => used.has(s.id)).length,
    sentences: sentences.length,
  };
}

/** "Taste is thin" shows once a rubric has 30 criteria and under 10% are Taste. */
export function tasteIsThin(total: number, taste: number): boolean {
  return total >= 30 && taste / total < 0.1;
}

/* ---------- Taking the rubric out ---------- */

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "project";
}

const oneLine = (s: string) => s.replace(/[\t\r\n]+/g, " ").trim();

/** Tab-separated rows for a sheet: #, Criterion, Type, Score. */
export function toTsv(ordered: Criterion[]): string {
  return ordered.map((c, i) => [i + 1, oneLine(c.text), c.type, c.score].join("\t")).join("\n");
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CSV_COLUMNS = [
  "#",
  "Criterion",
  "Type",
  "Score",
  "Negative",
  "Source",
  "Sentence",
  "Why",
  "Where to check",
] as const;

export function toCsv(ordered: Criterion[], sentenceFor: (c: Criterion) => string): string {
  const rows = ordered.map((c, i) =>
    [
      i + 1,
      c.text,
      c.type,
      c.score,
      c.score < 0 ? "yes" : "no",
      c.source === "ai" ? "AI idea" : "Typed",
      sentenceFor(c),
      c.why,
      c.where_to_check,
    ]
      .map(csvCell)
      .join(","),
  );
  return [CSV_COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
}

const backupSchema = z.object({
  app: z.literal("rubric-garden"),
  version: z.literal(1),
  name: z.string().min(1).max(200),
  goal: z.number().int().min(1).max(100000),
  scoreRange: z.object({
    min: z.number().int(),
    max: z.number().int(),
    negativeNear: z.number().int(),
    negativeFar: z.number().int(),
  }),
  houseRules: z.string(),
  ownVoice: z.string(),
  prompt: z.string(),
  sentences: z.array(z.string()),
  criteria: z.array(
    z.object({
      text: z.string(),
      type: z.enum(CRITERION_TYPES),
      score: z.number().int(),
      negative: z.boolean(),
      sentences: z.array(z.number().int().min(0)),
      sentenceText: z.string(),
      why: z.string(),
      whereToCheck: z.string(),
      source: z.enum(["ai", "typed"]),
      addedAt: z.string(),
    }),
  ),
});
export type Backup = z.infer<typeof backupSchema>;

export function buildBackup(
  project: ProjectSettings,
  sentences: Sentence[],
  criteria: Criterion[],
): Backup {
  const sorted = [...sentences].sort((a, b) => a.position - b.position);
  const index = new Map(sorted.map((s, i) => [s.id, i]));
  return {
    app: "rubric-garden",
    version: 1,
    name: project.name,
    goal: project.criterion_goal,
    scoreRange: {
      min: project.score_min,
      max: project.score_max,
      negativeNear: project.negative_score_near,
      negativeFar: project.negative_score_far,
    },
    houseRules: project.rules,
    ownVoice: project.own_voice,
    prompt: project.prompt,
    sentences: sorted.map((s) => s.text),
    criteria: orderCriteria(criteria, sentences, "added").map((c) => ({
      text: c.text,
      type: c.type,
      score: c.score,
      negative: c.score < 0,
      sentences: c.sentence_ids.map((id) => index.get(id)).filter((i) => i !== undefined),
      sentenceText: c.sentence_text,
      why: c.why,
      whereToCheck: c.where_to_check,
      source: c.source,
      addedAt: c.created_at,
    })),
  };
}

/** Returns the backup, or null when the file is not a backup this app understands. */
export function parseBackup(raw: string): Backup | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) return null;
  const count = parsed.data.sentences.length;
  if (parsed.data.criteria.some((c) => c.sentences.some((i) => i >= count))) return null;
  return parsed.data;
}
