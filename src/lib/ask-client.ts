import type { AnswerEvent, Paid, Question, Source } from "./claude.server";
import { eventLines } from "./event-lines";
import { bearer, GardenError } from "./garden-error";

export type PageQuestion = Pick<
  Question,
  "messages" | "images" | "json" | "search" | "effort" | "pay"
>;
export interface PageAnswer {
  text: string;
  truncated: boolean;
  model: string;
  sources: Source[];
  paid: Paid;
}

/** Sends a question to /api/ask and hands the answer on while it is being written. */
export async function askThe(
  q: PageQuestion,
  { signal, onText }: { signal: AbortSignal; onText: (piece: string) => void },
): Promise<PageAnswer> {
  let res: Response;
  try {
    res = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: await bearer() },
      body: JSON.stringify(q),
      signal,
    });
  } catch (e) {
    if (e instanceof GardenError) throw e;
    throw new GardenError("upstream_error", "There is no connection to the app.");
  }
  if (!res.ok || !res.body) {
    const said = (await res.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    throw new GardenError(
      said?.code ?? "upstream_error",
      said?.message ?? `The app answered with ${res.status}.`,
    );
  }
  let text = "";
  try {
    for await (const e of eventLines<AnswerEvent>(res.body)) {
      if (e.t === "text") {
        text += e.d;
        onText(e.d);
      } else if (e.t === "error") throw new GardenError(e.code, e.message, e.paid);
      else
        return {
          text,
          truncated: e.truncated,
          model: e.model,
          sources: e.sources,
          paid: e.paid,
        };
    }
  } catch (e) {
    if (e instanceof GardenError) throw e;
  }
  throw new GardenError("upstream_error", "The connection dropped part way.");
}
