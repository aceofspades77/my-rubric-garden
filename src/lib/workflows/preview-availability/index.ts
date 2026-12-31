import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";
import { checkPreviewAvailability } from "./check.server";

export const previewAvailability = createWorkflow({
  id: "preview-availability",
  version: "v1",
  description: "Checks that the published public preview and its garden page return HTTP 200, without accessing private work or using AI.",
  input: z.object({}),
  output: z.object({ available: z.boolean(), pagesChecked: z.number() }),
}).handler(async (ctx) => {
  return await ctx.step("check-public-preview", () => checkPreviewAvailability(), {
    timeout: 25000,
    meta: {
      title: "Check public preview",
      description: `Checks whether the published home page and public garden page answer successfully.
- Sends no sign-in details and does not open private projects, files, or connected accounts.
- Checks only HTTP availability, not whether the screen or its buttons work.
- Gives each page 10 seconds to respond and marks the run failed on an error or any status other than 200.
- Saves only the availability result; does not save page content, use AI, or send notifications.`,
    },
  });
});