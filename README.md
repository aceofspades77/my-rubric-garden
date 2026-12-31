# Rubric Garden

A private workspace for writing grading rubrics, one criterion at a time. Only the owner can sign in.

The garden itself is one page, in `public/rg/`. It is the same page as on claude.ai (Rubric Garden v6). This app around it
adds the sign-in, keeps the projects in the app's own database, and passes questions on to Claude.

## Bringing in a newer version of the page

1. Copy the page's files over the ones in `public/rg/`. Leave `lovable-runtime.js` where it is.
2. In the new `public/rg/index.html`, put this line right after `<meta charset="utf-8">`:
   `<script src="lovable-runtime.js"></script>`
3. Publish.

Nothing else has to change, and saved projects stay as they are.

## Who pays for Claude's answers

- Without anything else, answers go through Lovable's built-in AI and use Lovable credits.
- With a secret named `ANTHROPIC_API_KEY` (More, Secrets, Add secret, then publish), they go straight to Anthropic and are
  billed there. On the garden's More tab the owner can switch between the two.
- The model is set in `src/lib/claude-model.ts`.

## What is where

| Part | File |
| --- | --- |
| The page's services on Lovable | `public/rg/lovable-runtime.js` |
| What the page may ask of the app | `src/lib/garden-host.ts` |
| The frame around the page | `src/routes/_authenticated/garden.tsx` |
| Questions to Claude | `src/routes/api/ask.ts`, `src/lib/claude.server.ts` |
| Grader pictures | `src/routes/[_]blob.$id.ts`, private bucket `garden-files` |
| Documents and row rules | table `garden_docs`, functions `garden_put`, `garden_lock`, `is_allowed_owner` |


## Google Drive, Docs and Sheets

Each person connects their own Google account, under More or with "Connect Google" above a project. The app then makes a
folder for the project in that person's Drive, with a Sheet (rubric, change log) and a Doc (prompt), and keeps them up to date.
It sees only the files it made itself.

It needs a Google OAuth client of type Web application, with `<the site's address>/google` as authorized redirect URI, the
Drive, Docs and Sheets APIs turned on, and the secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them the site
shows no Google buttons. A new client secret means that everybody connects once more.

## People, and who answers their questions

The owner lets people in on the More tab. Everybody has their own projects, their own Google account and their own AI account:
a linked Claude Console organization, a Claude API key (both Claude Fable 5.2), or an OpenAI API key (GPT-6.3 Astra). Lovable
credits and the site's own `ANTHROPIC_API_KEY` are for the owner's questions only.

| Secret | What for |
| --- | --- |
| `GARDEN_SEAL_KEY` | 32 or more random characters. Without it nobody can bring an AI account. A new one means that everybody connects again |
| `GOOGLE_PICKER_KEY` | A Google API key for the Google Picker API, limited to this site and docs.google.com. Without it only new files can be made |
| `CLAUDE_APP_ID`, `CLAUDE_APP_SECRET` | An OAuth app in the Claude Console with Linked billing, redirect address `<the site's address>/claude`. Needs `ANTHROPIC_API_KEY` of the same organization. Without them, linking is not offered |
