import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  criteriaQuery,
  projectsQuery,
  resetSaveState,
  retryFailedSaves,
  sentencesQuery,
  useGardenActions,
  useSaveState,
  type Project,
} from "@/lib/garden-data";
import { rubricStats } from "@/lib/rubric";
import { cn } from "@/lib/utils";

import { BrandMark } from "./Brand";
import { DraftTab } from "./DraftTab";
import { LoadTab } from "./LoadTab";
import { RubricTab } from "./RubricTab";
import { RulesTab } from "./RulesTab";

const route = getRouteApi("/_authenticated/garden");
const gate = getRouteApi("/_authenticated");

const TABS = [
  { id: "load", label: "1 Load" },
  { id: "draft", label: "2 Draft" },
  { id: "rubric", label: "3 My rubric" },
  { id: "rules", label: "House rules" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const SIZES = [13, 14, 15, 16, 17, 18, 20, 22];
const SIZE_KEY = "rubric-garden-text-size";

type DialogKind = "new" | "rename" | "delete" | null;

export function GardenApp() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { userEmail } = gate.useRouteContext();
  const queryClient = useQueryClient();
  const actions = useGardenActions();
  const saveState = useSaveState();
  const { data: projects } = useSuspenseQuery(projectsQuery);

  const project = projects.find((p) => p.id === search.project) ?? projects[0] ?? null;
  const tab: TabId = TABS.find((t) => t.id === search.tab)?.id ?? "load";
  const projectId = project?.id ?? "";

  const sentencesQ = useQuery({ ...sentencesQuery(projectId), enabled: Boolean(project) });
  const criteriaQ = useQuery({ ...criteriaQuery(projectId), enabled: Boolean(project) });
  const sentences = sentencesQ.data;
  const criteria = criteriaQ.data;
  const stats = useMemo(() => rubricStats(criteria ?? [], sentences ?? []), [criteria, sentences]);

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [size, setSize] = useState(16);

  useEffect(() => {
    const stored = Number(window.localStorage.getItem(SIZE_KEY));
    if (SIZES.includes(stored)) setSize(stored);
  }, []);
  useEffect(() => {
    document.documentElement.style.fontSize = `${size}px`;
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [size]);
  const step = (by: number) => {
    const next = SIZES[SIZES.indexOf(size) + by];
    if (next === undefined) return;
    setSize(next);
    window.localStorage.setItem(SIZE_KEY, String(next));
  };

  const go = (patch: { tab?: string; project?: string; order?: string; show?: string }) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    resetSaveState();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  const goal = project?.criterion_goal ?? 0;

  return (
    <div className="min-h-screen">
      <header className="z-30 md:sticky md:top-0 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-2">
              <BrandMark className="size-8 shrink-0" />
              <span className="font-display text-lg leading-none">Rubric Garden</span>
            </div>
            {project && (
              <Select value={project.id} onValueChange={(id) => go({ project: id })}>
                <SelectTrigger aria-label="Project" className="h-9 w-full min-w-0 bg-card sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" onClick={() => setDialog("new")}>
                New project
              </Button>
              {project && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setDialog("rename")}>
                    Rename
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDialog("delete")}>
                    Delete project
                  </Button>
                </>
              )}
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Button size="sm" variant="outline" aria-label="Make the text smaller" disabled={size === SIZES[0]} onClick={() => step(-1)}>
                A−
              </Button>
              <Button size="sm" variant="outline" aria-label="Make the text larger" disabled={size === SIZES[SIZES.length - 1]} onClick={() => step(1)}>
                A+
              </Button>
              <Button size="sm" variant="ghost" title={userEmail} onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </div>

          {project && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-semibold tabular-nums">
                  {stats.total} of {goal} criteria
                </span>
                <Progress
                  aria-label="Criteria against the goal"
                  value={goal > 0 ? Math.min(100, (stats.total / goal) * 100) : 0}
                  className="h-2 w-28 sm:w-40"
                />
              </div>
              <span className="text-muted-foreground tabular-nums">
                Explicit {stats.byType.Explicit} · Implicit {stats.byType.Implicit} · Taste {stats.byType.Taste}
              </span>
              <span className="ml-auto" aria-live="polite">
                {saveState === "error" ? (
                  <button
                    type="button"
                    className="cursor-pointer rounded-md bg-destructive/10 px-2 py-0.5 font-medium text-destructive underline-offset-4 hover:underline"
                    onClick={retryFailedSaves}
                  >
                    Not saved yet. Try again
                  </button>
                ) : (
                  <span className="text-muted-foreground">
                    {saveState === "saving" ? "Saving…" : "Saved to your account"}
                  </span>
                )}
              </span>
            </div>
          )}

          {project && (
            <nav aria-label="Steps" className="-mb-2 flex gap-1 overflow-x-auto">
              {TABS.map((t) => (
                <route.Link
                  key={t.id}
                  to="."
                  search={(prev) => ({ ...prev, tab: t.id })}
                  aria-current={tab === t.id ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap rounded-t-lg border border-b-0 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground",
                    tab === t.id && "border-border bg-card text-foreground",
                  )}
                >
                  {t.label}
                </route.Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-5">
        {!project ? (
          <section className="mx-auto mt-10 max-w-md rounded-2xl border bg-card p-8 text-center">
            <BrandMark className="mx-auto size-14" />
            <h1 className="mt-4 font-display text-2xl">No projects yet</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              A project holds one prompt, its rubric and its house rules. Start your first one.
            </p>
            <Button className="mt-5" size="lg" onClick={() => setDialog("new")}>
              New project
            </Button>
          </section>
        ) : sentencesQ.isError || criteriaQ.isError ? (
          <section className="mx-auto mt-10 max-w-md rounded-2xl border bg-card p-8 text-center">
            <h1 className="font-display text-xl">This project did not load</h1>
            <Button
              className="mt-4"
              onClick={() => {
                void sentencesQ.refetch();
                void criteriaQ.refetch();
              }}
            >
              Try again
            </Button>
          </section>
        ) : !sentences || !criteria ? (
          <p className="mt-10 text-center text-muted-foreground">Opening {project.name}…</p>
        ) : tab === "load" ? (
          <LoadTab key={project.id} project={project} sentences={sentences} actions={actions} />
        ) : tab === "draft" ? (
          <DraftTab
            key={project.id}
            project={project}
            sentences={sentences}
            criteria={criteria}
            actions={actions}
            onGoLoad={() => go({ tab: "load" })}
          />
        ) : tab === "rubric" ? (
          <RubricTab
            key={project.id}
            project={project}
            sentences={sentences}
            criteria={criteria}
            actions={actions}
            order={search.order}
            show={search.show}
            onView={(patch) => go(patch)}
            onOpenProject={(id) => go({ project: id, tab: "rubric" })}
          />
        ) : (
          <RulesTab
            key={project.id}
            project={project}
            actions={actions}
            onDelete={() => setDialog("delete")}
          />
        )}
      </main>

      <NameDialog
        open={dialog === "new"}
        title="New project"
        description="Give it a name you will recognise in the list."
        action="Create"
        initial=""
        onClose={() => setDialog(null)}
        onSubmit={async (name) => {
          const created = await actions.createProject(name);
          go({ project: created.id, tab: "load" });
        }}
      />
      {project && (
        <NameDialog
          open={dialog === "rename"}
          title="Rename project"
          description="The new name shows in the project list."
          action="Rename"
          initial={project.name}
          onClose={() => setDialog(null)}
          onSubmit={async (name) => actions.updateProject(project.id, { name })}
        />
      )}
      {project && (
        <DeleteDialog
          open={dialog === "delete"}
          project={project}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await actions.deleteProject(project.id);
            const next = projects.find((p) => p.id !== project.id);
            void navigate({ to: ".", search: next ? { project: next.id } : {} });
          }}
        />
      )}
    </div>
  );
}

function NameDialog({
  open,
  title,
  description,
  action,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description: string;
  action: string;
  initial: string;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setName(initial);
      setError(null);
    }
  }, [open, initial]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(clean);
      onClose();
    } catch {
      setError("Not saved yet. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="project-name">Project name</Label>
            <Input id="project-name" autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !name.trim()}>
              {action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  open,
  project,
  onClose,
  onConfirm,
}: {
  open: boolean;
  project: Project;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) setError(null);
  }, [open]);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display">Delete "{project.name}"?</AlertDialogTitle>
          <AlertDialogDescription>
            Its prompt, its rubric and its house rules are deleted for good. Other projects are not touched.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={(e) => {
              e.preventDefault();
              onConfirm().then(onClose, () => setError("Not deleted. Try again."));
            }}
          >
            Delete project
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
