import { describe, expect, it } from "vitest";
import { mergeTranscript } from "./transcript";
describe("mergeTranscript", () => {
  it("sorts by time with caller first on ties without mutating input", () => {
    const input = [
      { start_s: 2, speaker: "agent" },
      { start_s: 1, speaker: "agent" },
      { start_s: 1, speaker: "caller" },
    ];
    expect(mergeTranscript(input).map((s) => s.speaker)).toEqual([
      "caller",
      "agent",
      "agent",
    ]);
    expect(input[0].start_s).toBe(2);
  });
});
