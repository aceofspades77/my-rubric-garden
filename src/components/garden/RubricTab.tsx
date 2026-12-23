import { memo, useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useDraft } from "@/hooks/use-draft";
import { downloadFile } from "@/lib/download";
import type { CriterionPatch, GardenActions, Project } from "@/lib/garden-data";
import {
  buildBackup,
  findRepeats,
  headsUps,
  orderCriteria,
  parseBackup,
  rubricStats,
  slugify,
  tasteIsThin,
  toCsv,
  toTsv,
  type Criterion,
  type OrderMode,
  type Sentence,
} from "@/lib/rubric";
import { cn } from "@/lib/utils";

import { Choice, HeadsUpChips, NumberBox, textBoxClass, TypeChoice } from "./bits";

const ORDERS: { value: OrderMode; label: string }[] = [
  { value: "prompt", label: "Follow the prompt" },
  { value: "added", label: "Order I added them" },
  { value: "type", label: "Group by type" },
];

const CHIPS = [
  { id: "explicit", label: "Explicit" },
  { id: "implicit", label: "Implicit" },
  { id: "taste", label: "Taste" },
  { id: "negative", label: "Negative" },
  { id: "headsups", label: "Heads-ups" },
  { id: "repeats", label: "Possible repeats" },
] as const;

export function RubricTab({
  project,
  sentences,
  criteria,
  actions,
  order,
  show,
  onView,
  onOpenProject,
}: {
  project: Project;
  sentences: Sentence[];
  criteria: Criterion[];
  actions: GardenActions;
  order: string | undefined;
  show: string | undefined;
  onView: (patch: { order?: string; show?: string }) => void;
  onOpenProject: (id: string) => void;
}) {
  const mode: OrderMode = ORDERS.find((o) => o.value === order)?.value ?? "prompt";
  const active = useMemo(() => new Set((show ?? "").split(",").filter(Boolean)), [show]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [backupNote, setBackupNote] = useState<string | null>(null);

  const stats = useMemo(() => rubricStats(criteria, sentences), [criteria, sentences]);
  const sentenceText = useMemo(() => new Map(sentences.map((s) => [s.id, s.text])), [sentences]);
  const fromFor = useCallback(
    (c: Criterion) => {
      const live = c.sentence_ids.map((id) => sentenceText.get(id)).filter((t) => t !== undefined);
      return live.length ? live.join(" ") : c.sentence_text;
    },
    [sentenceText],
  );

  // Numbers, repeats and exports always use every criterion, in the order picked.
  const rows = useMemo(() => {
    const ordered = orderCriteria(criteria, sentences, mode);
    const repeats = findRepeats(ordered.map((c) => c.text));
    return ordered.map((c, i) => ({ c, n: i + 1, repeat: repeats[i] ?? null, flagged: headsUps(c.text).length > 0 }));
  }, [criteria, sentences, mode]);
  const ordered = useMemo(() => rows.map((r) => r.c), [rows]);

  const visible = rows.filter(({ c, repeat, flagged }) => {
    const types = ["explicit", "implicit", "taste"].filter((t) => active.has(t));
    if (types.length && !types.includes(c.type.toLowerCase())) return false;
    if (active.has("negative") && c.score >= 0) return false;
    if (active.has("headsups") && !flagged) return false;
    if (active.has("repeats") && repeat === null) return false;
    return true;
  });

  const toggle = (id: string) => {
    const next = new Set(active);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onView({ show: [...next].join(",") });
  };

  const patch = useCallback(
    (id: string, p: CriterionPatch) => actions.updateCriterion(project.id, id, p),
    [actions, project.id],
  );
  const remove = useCallback((id: string) => actions.removeCriterion(project.id, id), [actions, project.id]);

  const slug = slugify(project.name);

  async function copyRows() {
    try {
      await navigator.clipboard.writeText(toTsv(ordered));
      toast.success(`Copied ${ordered.length} ${ordered.length === 1 ? "row" : "rows"}. Paste them into your sheet.`);
    } catch {
      toast.error("The rows could not be copied. Allow clipboard access and try again.");
    }
  }

  async function openBackup(file: File | undefined) {
    if (!file) return;
    setBackupNote(null);
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      setBackupNote("That file could not be read. Nothing was changed.");
      return;
    }
    const backup = parseBackup(raw);
    if (!backup) {
      setBackupNote("That file is not a backup this app understands. Nothing was changed.");
      return;
    }
    try {
      const created = await actions.importBackup(backup);
      toast.success(`Opened as a new project: ${created.name}`);
      onOpenProject(created.id);
    } catch {
      setBackupNote("The backup could not be saved to your account. Nothing was changed. Try again.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Criteria" value={`${stats.total} of ${project.criterion_goal}`} />
        <Tile label="Points on the table" value={String(stats.points)} />
        <Tile
          label="Mix of types"
          value={`${stats.byType.Explicit} · ${stats.byType.Implicit} · ${stats.byType.Taste}`}
          hint="Explicit · Implicit · Taste"
        />
        <Tile label="Negative criteria" value={String(stats.negative)} />
        <Tile label="Sentences covered" value={`${stats.covered} of ${stats.sentences}`} />
      </div>

      {tasteIsThin(stats.total, stats.byType.Taste) && (
        <p role="note" className="rounded-xl border border-warn bg-warn-soft px-4 py-2.5 text-sm text-warn-ink">
          <span className="font-semibold">Taste is thin.</span> Under 10% of your criteria are Taste. Try "More Taste" on a few sentences.
        </p>
      )}

      <section className="rounded-2xl border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={!ordered.length} onClick={() => void copyRows()}>
            Copy rows for a sheet
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!ordered.length}
            onClick={() => downloadFile(toCsv(ordered, fromFor), `${slug}-rubric.csv`, "text/csv;charset=utf-8")}
          >
            Download CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadFile(
                JSON.stringify(buildBackup(project, sentences, criteria), null, 2),
                `${slug}-backup.json`,
                "application/json",
              )
            }
          >
            Download backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Open a backup file"
            onChange={(e) => {
              void openBackup(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            Open a backup
          </Button>
        </div>
        {backupNote && (
          <p role="alert" className="mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {backupNote}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="flex flex-wrap items-center gap-2">
            Order
            <Choice label="Order" value={mode} options={ORDERS} onChange={(v) => onView({ order: v })} />
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            Show only
            {CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active.has(chip.id)}
                onClick={() => toggle(chip.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-2.5 py-0.5 text-sm",
                  active.has(chip.id) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                )}
              >
                {chip.label}
              </button>
            ))}
          </span>
        </div>
      </section>

      {!rows.length ? (
        <p className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
          Your rubric is empty. Add criteria on tab 2 and they show here.
        </p>
      ) : !visible.length ? (
        <p className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
          No criteria match the chips you picked.
        </p>
      ) : (
        <div>
          {active.size > 0 && (
            <p className="mb-2 text-sm text-muted-foreground tabular-nums">
              Showing {visible.length} of {rows.length}. Copy and CSV still hold all {rows.length}.
            </p>
          )}
          <div className="hidden grid-cols-[3rem_minmax(0,1fr)_17rem_5rem_2rem] gap-3 px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>#</span>
            <span>Criterion</span>
            <span>Type</span>
            <span>Score</span>
            <span />
          </div>
          <ul className="space-y-2">
            {visible.map(({ c, n, repeat }) => (
              <Row key={c.id} c={c} n={n} repeat={repeat === null ? null : repeat + 1} from={fromFor(c)} onPatch={patch} onRemove={remove} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-xl tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const Row = memo(function Row({
  c,
  n,
  repeat,
  from,
  onPatch,
  onRemove,
}: {
  c: Criterion;
  n: number;
  repeat: number | null;
  from: string;
  onPatch: (id: string, patch: CriterionPatch) => void;
  onRemove: (id: string) => void;
}) {
  const { draft, change, flush } = useDraft(c.text, (text) => onPatch(c.id, { text }));
  const flags = headsUps(draft);
  const ai = c.source === "ai";
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-xl p-3 md:grid-cols-[3rem_minmax(0,1fr)_17rem_5rem_2rem] md:items-start",
        ai ? "ai-words" : "own-words",
      )}
    >
      <span
        className="col-span-2 text-sm font-semibold tabular-nums md:col-span-1 md:pt-2"
        title={ai ? "From an AI idea" : "Typed by you"}
      >
        {ai && <span aria-hidden="true" className="text-idea-ink">✦ </span>}
        {n}
        {c.score < 0 && <span className="ml-2 rounded-full bg-own-soft px-2 py-0.5 text-xs font-medium text-own-ink md:hidden">negative</span>}
      </span>
      <div className="col-span-2 min-w-0 space-y-1.5 md:col-span-1">
        <textarea
          aria-label={`Criterion ${n}`}
          value={draft}
          onChange={(e) => change(e.target.value)}
          onBlur={flush}
          className={`${textBoxClass} min-h-10`}
        />
        {from && (
          <p className="break-words text-xs text-muted-foreground">
            <span className="font-semibold">From:</span> {from}
          </p>
        )}
        <HeadsUpChips flags={flags} />
        {repeat !== null && <p className="text-xs font-medium text-warn-ink">Reads a lot like criterion {repeat}</p>}
      </div>
      <div className="col-span-2 md:col-span-1">
        <TypeChoice value={c.type} onChange={(type) => onPatch(c.id, { type })} />
      </div>
      <div>
        <NumberBox label={`Score for criterion ${n}`} value={c.score} onChange={(score) => score !== 0 && onPatch(c.id, { score })} />
      </div>
      <button
        type="button"
        aria-label={`Remove criterion ${n}`}
        onClick={() => onRemove(c.id)}
        className="size-9 cursor-pointer justify-self-end rounded-md text-lg leading-none text-muted-foreground hover:bg-card hover:text-foreground"
      >
        ×
      </button>
    </li>
  );
});
