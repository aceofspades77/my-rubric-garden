import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useDraft } from "@/hooks/use-draft";
import type { GardenActions, Project } from "@/lib/garden-data";
import { splitSentences, type Sentence } from "@/lib/rubric";

import { textBoxClass } from "./bits";

export function LoadTab({
  project,
  sentences,
  actions,
}: {
  project: Project;
  sentences: Sentence[];
  actions: GardenActions;
}) {
  const { draft, change, flush } = useDraft(project.prompt, (text) => actions.savePrompt(project.id, text), 900);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const found = useMemo(() => splitSentences(draft), [draft]);

  async function loadFile(file: File | undefined) {
    if (!file) return;
    setFileNote(null);
    if (!/\.(txt|md)$/i.test(file.name)) {
      setFileNote("That file was not loaded. Pick a .txt or .md file.");
      return;
    }
    try {
      const text = await file.text();
      change(text);
      flush();
      setFileNote(`Loaded ${file.name}.`);
    } catch {
      setFileNote("That file could not be read. Nothing was changed.");
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="prompt" className="font-display text-xl">
            The prompt
          </label>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              className="sr-only"
              aria-label="Load the prompt from a .txt or .md file"
              onChange={(e) => {
                void loadFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              Load from a .txt or .md file
            </Button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste the task text exactly as the model receives it.
        </p>
        <textarea
          id="prompt"
          value={draft}
          onChange={(e) => change(e.target.value)}
          onBlur={flush}
          spellCheck={false}
          placeholder="Paste the prompt here"
          className={`${textBoxClass} own-words mt-3 min-h-72 font-mono`}
        />
        {fileNote && <p role="status" className="mt-2 text-sm text-muted-foreground">{fileNote}</p>}
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl">
          <span className="tabular-nums">{found.length}</span> {found.length === 1 ? "sentence" : "sentences"} found
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {sentences.length
            ? "Saved in this order. Edit the prompt and they are split again. Criteria stay with sentences whose wording did not change."
            : "Sentences show here once there is a prompt."}
        </p>
        <ol className="mt-3 max-h-[60vh] space-y-1.5 overflow-y-auto pr-1 text-sm">
          {found.map((text, i) => (
            <li key={`${i}-${text}`} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-1 rounded-md bg-muted px-2 py-1.5">
              <span className="text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="break-words">{text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
