import { describe, expect, it } from "vitest";
import { countIssues, issueKind, ISSUE_LABELS } from "./issues";
const e = (issue: string, ok = false) => ({ details: { issue }, ok });
describe("issues", () => {
  it("only identifies failed known issues", () => {
    expect(issueKind(e("slow_reply"))).toBe("slow_reply");
    expect(issueKind(e("slow_reply", true))).toBeNull();
    expect(issueKind(e("other"))).toBeNull();
  });
  it("counts every kind including zeroes", () =>
    expect(
      countIssues([
        e("slow_reply"),
        e("slow_reply"),
        e("no_reply"),
        e("ignored_interruption"),
        e("missed_language_switch", true),
      ]),
    ).toEqual({
      slow_reply: 2,
      no_reply: 1,
      ignored_interruption: 1,
      missed_language_switch: 0,
    }));
  it("labels issues", () =>
    expect(ISSUE_LABELS.missed_language_switch).toBe(
      "Missed language switch (experimental)",
    ));
});
