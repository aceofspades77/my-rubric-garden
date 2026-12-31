import { z } from "zod";

import { answering, Refusal, roleOf, rows } from "./person.server";

const email = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(
    z
      .string()
      .max(320)
      .regex(/^[^@\s]+@[^@\s]+$/),
  );
const asked = z.discriminatedUnion("do", [
  z.object({ do: z.literal("list") }),
  z.object({ do: z.literal("add"), email }),
  z.object({ do: z.literal("remove"), email }),
]);

/** The owner's list of who may sign in. The database refuses everybody else as well. */
export const answerPeople = answering(asked, "The list could not be reached", async (who, q) => {
  if ((await roleOf(who)) !== "owner")
    throw new Refusal("permission_denied", "Only the owner decides who may sign in", 403);
  const list = async () =>
    (await (
      await rows(who, "garden_people", "GET", "select=email,role&order=added_at")
    ).json()) as { email: string; role: string }[];
  if (q.do === "add" && !(await list()).some((p) => p.email === q.email))
    await rows(who, "garden_people", "POST", "", { email: q.email });
  if (q.do === "remove")
    await rows(who, "garden_people", "DELETE", `email=eq.${encodeURIComponent(q.email)}`);
  return { people: await list() };
});
