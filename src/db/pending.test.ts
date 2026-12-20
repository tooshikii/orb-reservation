import { describe, expect, it } from "vitest";
import { pendingTags } from "./pending";

const journal = {
  entries: [
    { tag: "0000_a", when: 100 },
    { tag: "0001_b", when: 200 },
    { tag: "0002_c", when: 300 },
  ],
};

describe("pendingTags", () => {
  it("lists every entry when nothing is applied", () => {
    expect(pendingTags(journal, null)).toEqual(["0000_a", "0001_b", "0002_c"]);
  });

  it("lists entries newer than the last applied one", () => {
    expect(pendingTags(journal, 200)).toEqual(["0002_c"]);
  });

  it("lists nothing when the newest entry is applied", () => {
    expect(pendingTags(journal, 300)).toEqual([]);
  });

  it("compares like drizzle: strictly newer only", () => {
    expect(pendingTags(journal, 150)).toEqual(["0001_b", "0002_c"]);
  });
});
