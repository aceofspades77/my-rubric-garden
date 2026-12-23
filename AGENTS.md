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

- Access rule lives in two places that must agree: `src/lib/access.ts` (screens, server function) and the database (`is_allowed_owner()` in every row policy, plus the sign-up trigger). Why: the owner requires the allow-list to hold in the database, not only in the screens.
- Rubric rules (sentence splitting, heads-up flags, repeats, ordering, exports, backup format) are pure functions in `src/lib/rubric.ts`, tested in `src/test/rubric.test.ts`. Why: screens stay thin and the rules stay testable.
- The browser reads and writes rows through `src/lib/garden-data.ts` only; every write goes through its `saveOp` so the save line stays truthful. Why: one place reports "Saved / Saving / Not saved yet".
- AI calls run only in server functions (`src/lib/ideas.functions.ts` -> `ideas.server.ts`) through the Lovable AI Gateway SDK; on failure they return a message and never made-up ideas.
- Signed-in screens live under `src/routes/_authenticated/`; `/` only redirects to `/garden`.
