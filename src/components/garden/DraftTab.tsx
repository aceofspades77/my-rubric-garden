import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { GardenActions, Project } from "@/lib/garden-data";
import { suggestIdeas } from "@/lib/ideas.functions";
import { headsUps, type Criterion, type CriterionType, type Sentence } from "@/lib/rubric";
import { cn } from "@/lib/utils";

import { Choice, HeadsUpChips, NumberBox, textBoxClass, TypeChoice } from "./bits";

type Focus = "any" | CriterionType | "negative";

interface Idea {
  id: string;
  text: string;
  type: CriterionType;
  score: number;
  why: string;
  where: string;
  addedId: string | null;
}

const keyOf = (ids: string[]) => [...ids].sort().join("+");
const NOT_REACHED = "The AI could not be reached, so it wrote no ideas. Nothing you typed was lost. Ask again in a moment.";

export function DraftTab({
  project,
  sentences,
  criteria,
  actions,
  onGoLoad,
}: {
  project: Project;
  sentences: Sentence[];
  criteria: Criterion[];
  actions: GardenActions;
  onGoLoad: () => void;
}) {
  const ask = useServerFn(suggestIdeas);
  const [picked, setPicked] = useState<string[]>([]);
  const [ideas, setIdeas] = useState<Record<string, Idea[]>>({});
  const [busy, setBusy] = useState<{ key: string; startedAt: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(() => sentences.filter((s) => picked.includes(s.id)), [sentences, picked]);
  const selectedIds = selected.map((s) => s.id);
  const key = keyOf(selectedIds);
  const cards = ideas[key] ?? [];

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of criteria) for (const id of c.sentence_ids) map.set(id, (map.get(id) ?? 0) + 1);
    return map;
  }, [criteria]);
  const covered = sentences.filter((s) => counts.has(s.id)).length;
  const savedHere = criteria.filter((c) => c.sentence_ids.some((id) => selectedIds.includes(id))).length;

  async function run(focus: Focus, ids: string[]) {
    if (busy || !ids.length) return;
    const k = keyOf(ids);
    setBusy({ key: k, startedAt: Date.now() });
    setError(null);
    try {
      const result = await ask({
        data: {
          projectId: project.id,
          sentenceIds: ids,
          count: focus === "any" ? project.ideas_per_ask : Math.ceil(project.ideas_per_ask / 2),
          focus,
          avoid: (ideas[k] ?? []).map((i) => i.text.slice(0, 1500)).slice(-80),
        },
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const fresh = result.ideas.map(
        (i): Idea => ({
          id: crypto.randomUUID(),
          text: i.text,
          type: i.type,
          score: i.score,
          why: i.why,
          where: i.where_to_check,
          addedId: null,
        }),
      );
      setIdeas((prev) => ({ ...prev, [k]: [...(prev[k] ?? []), ...fresh] }));
    } catch (e) {
      console.error(e);
      setError(NOT_REACHED);
    } finally {
      setBusy(null);
    }
  }

  function pick(id: string, shift: boolean) {
    const next = shift ? (picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]) : [id];
    const live = sentences.filter((s) => next.includes(s.id)).map((s) => s.id);
    setPicked(live);
    setError(null);
    if (project.auto_suggest && live.length && !(ideas[keyOf(live)] ?? []).length) void run("any", live);
  }

  const patchIdea = (id: string, patch: Partial<Idea>) =>
    setIdeas((prev) => ({ ...prev, [key]: (prev[key] ?? []).map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const dropIdea = (id: string) =>
    setIdeas((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((i) => i.id !== id) }));

  const sentenceText = selected.map((s) => s.text).join(" ");

  function addIdea(idea: Idea) {
    const addedId = actions.addCriterion(project.id, {
      text: idea.text.trim(),
      type: idea.type,
      score: idea.score,
      sentence_ids: selectedIds,
      sentence_text: sentenceText,
      why: idea.why,
      where_to_check: idea.where,
      source: "ai",
    });
    patchIdea(idea.id, { addedId });
  }

  function undoIdea(idea: Idea) {
    if (idea.addedId) actions.removeCriterion(project.id, idea.addedId);
    patchIdea(idea.id, { addedId: null });
  }

  if (!sentences.length) {
    return (
      <section className="mx-auto mt-6 max-w-md rounded-2xl border bg-card p-8 text-center">
        <h1 className="font-display text-xl">No sentences yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">Paste the prompt on tab 1 first. Its sentences then show here.</p>
        <Button className="mt-4" onClick={onGoLoad}>
          Go to 1 Load
        </Button>
      </section>
    );
  }

  const working = busy !== null;
  const notAdded = cards.filter((c) => !c.addedId).length;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <section className="rounded-2xl border bg-card p-3 sm:p-4 lg:sticky lg:top-36 lg:self-start">
        <h2 className="font-display text-xl">Sentences</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {covered} of {sentences.length}
          </span>{" "}
          covered. The number is how many criteria a sentence has. Shift-click a second one to work on a few as one.
        </p>
        <ol className="mt-3 max-h-72 space-y-1 overflow-y-auto pr-1 lg:max-h-[calc(100vh-19rem)]">
          {sentences.map((s, i) => {
            const on = picked.includes(s.id);
            const n = counts.get(s.id) ?? 0;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={(e) => pick(s.id, e.shiftKey)}
                  className={cn(
                    "grid w-full cursor-pointer grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-left text-sm hover:bg-accent",
                    on && "border-primary bg-secondary",
                  )}
                >
                  <span className="text-muted-foreground tabular-nums">{i + 1}</span>
                  <span className="break-words">{s.text}</span>
                  <span
                    aria-label={`${n} saved ${n === 1 ? "criterion" : "criteria"}`}
                    className={cn(
                      "rounded-full px-1.5 text-xs font-semibold tabular-nums",
                      n ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {n}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="min-w-0 space-y-4">
        {!selected.length ? (
          <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
            Click a sentence to draft criteria for it.
          </div>
        ) : (
          <>
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {selected.length === 1 ? "Working on this sentence" : `Working on these ${selected.length} sentences as one`}
              </p>
              <p className="mt-1 break-words text-base leading-relaxed">{sentenceText}</p>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {savedHere} saved in your rubric for {selected.length === 1 ? "it" : "them"}.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button disabled={working} onClick={() => void run("any", selectedIds)}>
                  ✦ Get {project.ideas_per_ask} ideas
                </Button>
                <div className="flex items-center gap-2 text-sm">
                  <span>Ideas per ask</span>
                  <Choice
                    label="Ideas per ask"
                    value={project.ideas_per_ask}
                    onChange={(n) => actions.updateProject(project.id, { ideas_per_ask: n })}
                    options={[10, 12, 15].map((n) => ({ value: n, label: String(n) }))}
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={project.auto_suggest}
                    onCheckedChange={(v) => actions.updateProject(project.id, { auto_suggest: v === true })}
                  />
                  suggest as soon as I click a sentence
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ["Explicit", "More Explicit"],
                    ["Implicit", "More Implicit"],
                    ["Taste", "More Taste"],
                    ["negative", "More negative criteria"],
                  ] as const
                ).map(([focus, label]) => (
                  <Button key={focus} size="sm" variant="outline" disabled={working} onClick={() => void run(focus, selectedIds)}>
                    {label}
                  </Button>
                ))}
              </div>

              {busy && <Working startedAt={busy.startedAt} elsewhere={busy.key !== key} />}
              {error && (
                <p role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>

            {cards.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl">
                  <span className="text-idea-ink">✦</span> Ideas from the AI
                </h2>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!notAdded}
                  onClick={() => setIdeas((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((i) => i.addedId) }))}
                >
                  Clear the ideas I did not add
                </Button>
              </div>
            )}
            <ul className="space-y-3">
              {cards.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  onChange={(patch) => patchIdea(idea.id, patch)}
                  onAdd={() => addIdea(idea)}
                  onUndo={() => undoIdea(idea)}
                  onDismiss={() => dropIdea(idea.id)}
                />
              ))}
            </ul>

            <OwnCriterion
              key={key}
              startScore={Math.min(project.score_min, project.score_max)}
              onAdd={(text, type, score) => {
                actions.addCriterion(project.id, {
                  text,
                  type,
                  score,
                  sentence_ids: selectedIds,
                  sentence_text: sentenceText,
                  why: "",
                  where_to_check: "",
                  source: "typed",
                });
                toast.success("Added to your rubric");
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}

function Working({ startedAt, elsewhere }: { startedAt: number; elsewhere: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <div role="status" className="mt-3">
      <div className="flex items-center justify-between gap-3 text-sm font-medium text-ai">
        <span>✦ The AI is writing ideas{elsewhere ? " for another sentence" : ""}…</span>
        <span className="tabular-nums">{seconds}s so far</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ai-soft" aria-hidden="true">
        <div className="ai-working-bar h-full w-2/5 rounded-full bg-ai" />
      </div>
    </div>
  );
}

function IdeaCard({
  idea,
  onChange,
  onAdd,
  onUndo,
  onDismiss,
}: {
  idea: Idea;
  onChange: (patch: Partial<Idea>) => void;
  onAdd: () => void;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const added = idea.addedId !== null;
  const flags = headsUps(idea.text);
  return (
    <li className="ai-words relative rounded-xl p-3 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span aria-hidden="true" className="mt-2 text-idea-ink">
            ✦
          </span>
          <textarea
            aria-label="Criterion text"
            value={idea.text}
            disabled={added}
            onChange={(e) => onChange({ text: e.target.value })}
            className={`${textBoxClass} min-h-11 disabled:opacity-80`}
          />
        </div>
        <button
          type="button"
          aria-label="Dismiss this idea"
          onClick={onDismiss}
          className="size-8 shrink-0 cursor-pointer rounded-md text-lg leading-none text-muted-foreground hover:bg-card hover:text-foreground"
        >
          ×
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-2">
          Type <TypeChoice value={idea.type} disabled={added} onChange={(type) => onChange({ type })} />
        </span>
        <span className="flex items-center gap-2">
          Score <NumberBox label="Score" value={idea.score} disabled={added} onChange={(score) => score !== 0 && onChange({ score })} />
          {idea.score < 0 && <span className="rounded-full bg-own-soft px-2 py-0.5 text-xs font-medium text-own-ink">negative</span>}
        </span>
      </div>
      <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
        <dt className="font-medium text-idea-ink">Why this criterion</dt>
        <dd className="break-words">{idea.why || "—"}</dd>
        <dt className="font-medium text-idea-ink">Where to check</dt>
        <dd className="break-words">{idea.where || "—"}</dd>
      </dl>
      {flags.length > 0 && (
        <div className="mt-2">
          <HeadsUpChips flags={flags} />
        </div>
      )}
      <div className="mt-3">
        {added ? (
          <Button size="sm" variant="outline" onClick={onUndo}>
            Added ✓ undo
          </Button>
        ) : (
          <Button size="sm" disabled={!idea.text.trim()} onClick={onAdd}>
            Add to my rubric
          </Button>
        )}
      </div>
    </li>
  );
}

function OwnCriterion({
  startScore,
  onAdd,
}: {
  startScore: number;
  onAdd: (text: string, type: CriterionType, score: number) => void;
}) {
  const [text, setText] = useState("");
  const [type, setType] = useState<CriterionType>("Explicit");
  const [score, setScore] = useState(startScore);
  const flags = headsUps(text);
  return (
    <div className="own-words rounded-xl p-3 sm:p-4">
      <label htmlFor="own-criterion" className="font-display text-lg">
        Write one yourself
      </label>
      <textarea
        id="own-criterion"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type a criterion in your own words"
        className={`${textBoxClass} mt-2 min-h-11`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-2">
          Type <TypeChoice value={type} onChange={setType} />
        </span>
        <span className="flex items-center gap-2">
          Score <NumberBox label="Score" value={score} onChange={(n) => n !== 0 && setScore(n)} />
        </span>
        <Button
          size="sm"
          disabled={!text.trim()}
          onClick={() => {
            onAdd(text.trim(), type, score);
            setText("");
          }}
        >
          Add to my rubric
        </Button>
      </div>
      {flags.length > 0 && (
        <div className="mt-2">
          <HeadsUpChips flags={flags} />
        </div>
      )}
    </div>
  );
}
