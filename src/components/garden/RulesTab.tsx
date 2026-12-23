import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDraft } from "@/hooks/use-draft";
import type { GardenActions, Project } from "@/lib/garden-data";
import { DEFAULT_RULES } from "@/lib/rubric";

import { NumberBox, textBoxClass } from "./bits";

export function RulesTab({
  project,
  actions,
  onDelete,
}: {
  project: Project;
  actions: GardenActions;
  onDelete: () => void;
}) {
  const rules = useDraft(project.rules, (text) => actions.updateProject(project.id, { rules: text }));
  const voice = useDraft(project.own_voice, (text) => actions.updateProject(project.id, { own_voice: text }));
  const [name, setName] = useState(project.name);
  useEffect(() => setName(project.name), [project.name]);
  const voiceCount = voice.draft.split("\n").filter((l) => l.trim()).length;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="rules" className="font-display text-xl">
            House rules
          </label>
          <Button
            variant="outline"
            size="sm"
            disabled={project.rules === DEFAULT_RULES}
            onClick={() => actions.updateProject(project.id, { rules: DEFAULT_RULES })}
          >
            Put the starting rules back
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          The AI follows these each time it writes a criterion. One rule per line.
        </p>
        <textarea
          id="rules"
          value={rules.draft}
          onChange={(e) => rules.change(e.target.value)}
          onBlur={rules.flush}
          className={`${textBoxClass} own-words mt-3 min-h-52`}
        />
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <label htmlFor="voice" className="font-display text-xl">
          Criteria in your own voice
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste 5 to 15 criteria you wrote and liked, one per line. The AI copies their length, rhythm and word choice.
        </p>
        <textarea
          id="voice"
          value={voice.draft}
          onChange={(e) => voice.change(e.target.value)}
          onBlur={voice.flush}
          className={`${textBoxClass} own-words mt-3 min-h-52`}
        />
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {voiceCount} so far{voiceCount > 0 && (voiceCount < 5 || voiceCount > 15) ? ". Aim for 5 to 15." : "."}
        </p>
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl">Goal and scores</h2>
        <div className="mt-3 space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-44 font-medium">Criterion goal</span>
            <NumberBox
              label="Criterion goal"
              value={project.criterion_goal}
              className="w-24"
              onChange={(n) => n >= 1 && actions.updateProject(project.id, { criterion_goal: n })}
            />
            <span className="text-muted-foreground">criteria</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-44 font-medium">Score for a criterion</span>
            <NumberBox
              label="Lowest score for a criterion"
              value={project.score_min}
              onChange={(n) => n >= 1 && actions.updateProject(project.id, { score_min: n })}
            />
            <span>to</span>
            <NumberBox
              label="Highest score for a criterion"
              value={project.score_max}
              onChange={(n) => n >= 1 && actions.updateProject(project.id, { score_max: n })}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-44 font-medium">Score for a negative one</span>
            <NumberBox
              label="Mildest score for a negative criterion"
              value={project.negative_score_near}
              onChange={(n) => n <= -1 && actions.updateProject(project.id, { negative_score_near: n })}
            />
            <span>to</span>
            <NumberBox
              label="Strongest score for a negative criterion"
              value={project.negative_score_far}
              onChange={(n) => n <= -1 && actions.updateProject(project.id, { negative_score_far: n })}
            />
          </div>
          <p className="text-muted-foreground">
            The AI keeps its scores inside these. You can still type any whole number on a criterion.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="font-display text-xl">This project</h2>
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = name.trim();
            if (clean && clean !== project.name) actions.updateProject(project.id, { name: clean });
          }}
        >
          <Input
            aria-label="Project name"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1 bg-card"
          />
          <Button type="submit" variant="outline" disabled={!name.trim() || name.trim() === project.name}>
            Rename
          </Button>
        </form>
        <Button variant="destructive" className="mt-4" onClick={onDelete}>
          Delete project
        </Button>
      </section>
    </div>
  );
}
