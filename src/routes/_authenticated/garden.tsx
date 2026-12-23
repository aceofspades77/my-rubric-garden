import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";

import { GardenApp } from "@/components/garden/GardenApp";
import { projectsQuery } from "@/lib/garden-data";

export interface GardenSearch {
  tab?: string;
  project?: string;
  order?: string;
  show?: string;
}

const text = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/_authenticated/garden")({
  validateSearch: (s: Record<string, unknown>): GardenSearch => {
    const out: GardenSearch = {};
    const tab = text(s["tab"]);
    const project = text(s["project"]);
    const order = text(s["order"]);
    const show = text(s["show"]);
    if (tab) out.tab = tab;
    if (project) out.project = project;
    if (order) out.order = order;
    if (show) out.show = show;
    return out;
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  head: () => ({
    meta: [
      { title: "Rubric Garden" },
      { name: "description", content: "Load a prompt, draft criteria sentence by sentence, and keep your rubric." },
      { property: "og:title", content: "Rubric Garden" },
      { property: "og:description", content: "Load a prompt, draft criteria sentence by sentence, and keep your rubric." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GardenApp,
  pendingComponent: () => (
    <div className="flex min-h-screen items-center justify-center text-muted-foreground">Opening your garden…</div>
  ),
  errorComponent: ({ error, reset }: ErrorComponentProps) => (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="font-display text-2xl">Your projects did not load</h1>
      <p className="text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={reset}>
        Try again
      </button>
    </div>
  ),
  notFoundComponent: () => <div className="p-8 text-center">Nothing here.</div>,
});
