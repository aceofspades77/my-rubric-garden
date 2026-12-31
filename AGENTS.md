<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The garden is the page in `public/rg/`, copied from claude.ai. Never edit, reformat or translate those files: newer versions are copied over them. Only two things there belong to this project: `lovable-runtime.js`, and the line in `index.html` that loads it first. Why: the owner develops the page elsewhere and brings it in whole.
- `lovable-runtime.js` gives the page the services it has on claude.ai (`window.claude.use`). It talks only to `window.__garden`, made by `src/lib/garden-host.ts` in `src/routes/_authenticated/garden.tsx`.
- Who may use the app stands in one place: the database function `public.is_allowed_owner()`, with the sign-up trigger beside it. The screens, `/api/ask`, every row policy and the file policies ask it. Never write the owner's address into code that reaches the browser. Why: the site's code is public, the address is not.
- Documents are rows of `public.garden_docs`, kept letter for letter (`json`, not `jsonb`), saved through `garden_put` only.
- Questions to Claude go through `src/routes/api/ask.ts` and `src/lib/claude.server.ts` only: through the Lovable AI Gateway or, when the owner has put `ANTHROPIC_API_KEY` into Secrets, straight to Anthropic. The owner asked for that second way. Failures are told as failures, never made-up answers, and neither questions nor answers are written to the log.
- Grader pictures are in the private bucket `garden-files` and shown at `/_blob/<id>`, because the page asks for them there.
- `/` only redirects to `/garden`. The tables `projects`, `sentences` and `criteria` belong to the first version of this app and are not used any more.
