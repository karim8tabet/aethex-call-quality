import { describe, expect, it } from "vitest";
import { diffConfig, diffLines } from "./configDiff";

describe("diffConfig", () => {
  it("returns only changed JSON values in field order", () => {
    expect(
      diffConfig(
        { same: 1, changed: { value: 1 }, removed: true },
        { same: 1, changed: { value: 2 }, added: "yes" },
      ),
    ).toEqual([
      { field: "added", before: undefined, after: "yes" },
      { field: "changed", before: { value: 1 }, after: { value: 2 } },
      { field: "removed", before: true, after: undefined },
    ]);
  });
});

describe("diffLines", () => {
  it("returns identical lines as same", () => {
    expect(diffLines("one\ntwo", "one\ntwo")).toEqual([
      { type: "same", text: "one" },
      { type: "same", text: "two" },
    ]);
  });

  it("adds lines to an empty string", () => {
    expect(diffLines("", "one\ntwo")).toEqual([
      { type: "add", text: "one" },
      { type: "add", text: "two" },
    ]);
  });

  it("shows one changed line in the middle", () => {
    expect(diffLines("one\nold\nthree", "one\nnew\nthree")).toEqual([
      { type: "same", text: "one" },
      { type: "remove", text: "old" },
      { type: "add", text: "new" },
      { type: "same", text: "three" },
    ]);
  });

  it("removes lines", () => {
    expect(diffLines("one\ntwo", "one")).toEqual([
      { type: "same", text: "one" },
      { type: "remove", text: "two" },
    ]);
  });
});
