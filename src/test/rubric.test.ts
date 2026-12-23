import { describe, expect, it } from "vitest";

import { ALLOWED_EMAIL, isAllowedEmail } from "@/lib/access";
import {
  buildBackup,
  DEFAULT_RULES,
  findRepeats,
  headsUps,
  orderCriteria,
  parseBackup,
  reconcileSentences,
  slugify,
  splitSentences,
  tasteIsThin,
  toCsv,
  toTsv,
  type Criterion,
  type Sentence,
} from "@/lib/rubric";

const crit = (over: Partial<Criterion>): Criterion => ({
  id: "c1",
  text: "The reply names the file it changed",
  type: "Explicit",
  score: 2,
  sentence_ids: [],
  sentence_text: "",
  why: "",
  where_to_check: "",
  source: "ai",
  created_at: "2026-01-01T00:00:00Z",
  ...over,
});

describe("access", () => {
  it("allows only the owner's address, in any letter case, as a whole address", () => {
    expect(ALLOWED_EMAIL).toBe("acealba1999@gmail.com");
    expect(isAllowedEmail("AceAlba1999@Gmail.com")).toBe(true);
    expect(isAllowedEmail("xacealba1999@gmail.com")).toBe(false);
    expect(isAllowedEmail("acealba1999@gmail.com.evil.com")).toBe(false);
    expect(isAllowedEmail("someone@gmail.com")).toBe(false);
    expect(isAllowedEmail(null)).toBe(false);
  });
});

describe("heads-ups", () => {
  it("flags each judgement word", () => {
    for (const w of ["correct", "proper", "appropriate", "reasonable", "adequate", "roughly"]) {
      expect(headsUps(`Uses a ${w} format`)).toContain("judgement word");
    }
    expect(headsUps("Lists the property names")).not.toContain("judgement word");
  });
  it("flags wording that tells the grader how to score", () => {
    for (const p of ["Pass if it compiles", "fail if empty", "Full credit for tests", "Deduct a point"]) {
      expect(headsUps(p)).toContain("tells the grader how to score");
    }
  });
  it("flags 'and' only past 9 words", () => {
    const flag = "'and' may be joining 2 checks";
    expect(headsUps("Names the file and the line")).not.toContain(flag);
    expect(headsUps("The reply names the file it changed and the exact line")).toContain(flag);
  });
  it("flags a semicolon, a long criterion and a non-ASCII character", () => {
    expect(headsUps("Names the file; names the line")).toContain("semicolon");
    expect(headsUps(Array(45).fill("word").join(" "))).not.toContain("long criterion");
    expect(headsUps(Array(46).fill("word").join(" "))).toContain("long criterion");
    expect(headsUps("Uses a caf\u00e9 example")).toContain("non-ASCII character");
    expect(headsUps("Names the file")).toEqual([]);
  });
});

describe("possible repeats and tips", () => {
  it("points at the criterion that shares most of its words", () => {
    expect(
      findRepeats([
        "The reply names the file it changed",
        "Includes a unit test for the parser",
        "The reply names the file that changed",
      ]),
    ).toEqual([2, null, 0]);
  });
  it("says Taste is thin from 30 criteria with under 10% Taste", () => {
    expect(tasteIsThin(29, 0)).toBe(false);
    expect(tasteIsThin(30, 2)).toBe(true);
    expect(tasteIsThin(30, 3)).toBe(false);
  });
});

describe("sentences", () => {
  it("splits text into sentences in order", () => {
    expect(
      splitSentences("Write a parser. It must handle e.g. commas!\n\n1. Add tests.\n- Keep it short"),
    ).toEqual(["Write a parser.", "It must handle e.g. commas!", "1. Add tests.", "- Keep it short"]);
  });
  it("keeps the id of a sentence whose wording did not change", () => {
    const old: Sentence[] = [
      { id: "a", text: "First.", position: 0 },
      { id: "b", text: "Second.", position: 1 },
    ];
    let n = 0;
    const { rows, removedIds } = reconcileSentences(old, ["New.", "Second.", "First!"], () => `n${++n}`);
    expect(rows).toEqual([
      { id: "n1", text: "New.", position: 0 },
      { id: "b", text: "Second.", position: 1 },
      { id: "n2", text: "First!", position: 2 },
    ]);
    expect(removedIds).toEqual(["a"]);
  });
});

describe("taking the rubric out", () => {
  const sentences: Sentence[] = [
    { id: "s1", text: "First.", position: 0 },
    { id: "s2", text: "Second.", position: 1 },
  ];
  const list = [
    crit({ id: "c1", text: 'Says "hello", then stops', sentence_ids: ["s2"], sentence_text: "Second." }),
    crit({
      id: "c2",
      text: "Leaves a TODO in the code",
      type: "Taste",
      score: -1,
      source: "typed",
      sentence_ids: ["s1"],
      sentence_text: "First.",
      why: "Small slip",
      where_to_check: "The diff",
      created_at: "2026-01-02T00:00:00Z",
    }),
  ];

  it("orders by the prompt, by when added, and by type", () => {
    expect(orderCriteria(list, sentences, "prompt").map((c) => c.id)).toEqual(["c2", "c1"]);
    expect(orderCriteria(list, sentences, "added").map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(orderCriteria(list, sentences, "type").map((c) => c.id)).toEqual(["c1", "c2"]);
  });
  it("copies 4 tab-separated columns: #, Criterion, Type, Score", () => {
    expect(toTsv(list)).toBe('1\tSays "hello", then stops\tExplicit\t2\n2\tLeaves a TODO in the code\tTaste\t-1');
  });
  it("writes the CSV with its 9 columns", () => {
    const lines = toCsv(list, (c) => c.sentence_text).trim().split("\r\n");
    expect(lines[0]).toBe("#,Criterion,Type,Score,Negative,Source,Sentence,Why,Where to check");
    expect(lines[1]).toBe('1,"Says ""hello"", then stops",Explicit,2,no,AI idea,Second.,,');
    expect(lines[2]).toBe("2,Leaves a TODO in the code,Taste,-1,yes,Typed,First.,Small slip,The diff");
  });
  it("round-trips a backup and refuses other files", () => {
    const project = {
      name: "Demo",
      criterion_goal: 500,
      score_min: 1,
      score_max: 4,
      negative_score_near: -1,
      negative_score_far: -3,
      rules: DEFAULT_RULES,
      own_voice: "",
      prompt: "First. Second.",
    };
    const backup = buildBackup(project, sentences, list);
    const back = parseBackup(JSON.stringify(backup));
    expect(back).toEqual(backup);
    expect(back?.criteria[1]?.sentences).toEqual([0]);
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup(JSON.stringify({ name: "x", criteria: [] }))).toBeNull();
    expect(parseBackup(JSON.stringify({ ...backup, app: "other" }))).toBeNull();
  });
  it("names files from the project name", () => {
    expect(slugify("My Project #2")).toBe("my-project-2");
    expect(slugify("***")).toBe("project");
  });
});
