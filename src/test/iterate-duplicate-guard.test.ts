import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Function-level regression: extract the actual legacy function and its helpers.
// This does not exercise the browser import flow or backend.
const source = readFileSync("public/rg/iterate.js", "utf8");
const js = source.split("\n");
const html = readFileSync("public/rg/index.html", "utf8").split("\n");
const line = (lines: string[], prefix: string) => {
  const found = lines.map((s) => s.trim()).find((s) => s.startsWith(prefix));
  if (!found) throw new Error(`Missing helper: ${prefix}`);
  return found;
};
const start = source.indexOf("function applyResults(");
const end = source.indexOf("/* the Task quality report", start);
if (start < 0 || end < 0) throw new Error("Missing applyResults");
const applyResults = new Function([
  line(html, "const NOSPACE ="), line(html, "const pairs ="),
  ...["const STOP =", "const tokset =", "function jaccard(", "const hitOf =", "function gotFor(", "const graded ="].map((prefix) => line(js, prefix)),
  source.slice(start, end), "return applyResults;",
].join("\n"))();

const makeTask = () => ({
  rows: [
    { o: { pts: 10 }, text: "red apples bright ripe market", pts: 10, res: { hit: "partial", got: 5 } },
    { o: { pts: 10 }, text: "blue ocean waves coastal water", pts: 8, res: null },
  ],
  base: { rows: [] },
});
describe("applyResults duplicate guard", () => {
  it("preserves the old duplicate result while applying a unique result", () => {
    const t = makeTask();
    const result = applyResults(t, [{ n: 1, hit: "yes" }, { n: 1, hit: "no" }, { n: 2, hit: "yes", got: 7 }]);
    expect(result).toEqual({ set: 1, odd: 0, duplicates: 2 });
    expect(t.rows[0]!.res).toEqual({ hit: "partial", got: 5 });
    expect(t.rows[1]!.res).toEqual({ hit: "yes", got: 7 });
  });
  it("skips duplicate targets reached by text remapping", () => {
    const t = makeTask();
    const result = applyResults(t, [{ n: 1, hit: "yes", text: t.rows[0]!.text }, { n: 2, hit: "no", text: t.rows[0]!.text }]);
    expect(result).toEqual({ set: 0, odd: 0, duplicates: 2 });
    expect(t.rows[0]!.res).toEqual({ hit: "partial", got: 5 });
  });
  it("ignores an invalid hit without blocking a valid result", () => {
    const t = makeTask();
    const result = applyResults(t, [{ n: 1, hit: "unknown" }, { n: 1, hit: "yes" }]);
    expect(result).toEqual({ set: 1, odd: 0, duplicates: 0 });
    expect(t.rows[0]!.res).toEqual({ hit: "yes", got: 10 });
  });
});
