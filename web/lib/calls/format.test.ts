import { describe, expect, it } from "vitest";
import {
  formatRecordedAt,
  formatSeconds,
  formatTime,
  handledRatio,
} from "./format";

describe("call formatting", () => {
  it.each([
    [0, "0:00"],
    [42.9, "0:42"],
    [125, "2:05"],
  ])("formats %s seconds", (n, expected) =>
    expect(formatTime(n)).toBe(expected),
  );
  it("formats optional seconds", () => {
    expect(formatSeconds(2.5)).toBe("2.5 s");
    expect(formatSeconds(null)).toBe("–");
  });
  it("formats recorded time in the call centre's time zone, not the server's", () => {
    // 17:07 UTC is 12:07 in Toronto (EST, UTC-5), whatever zone the test machine is in.
    expect(formatRecordedAt("2026-11-30T17:07:00+00:00")).toBe(
      "Nov 30, 2026, 12:07 PM",
    );
  });
  it("formats handled ratios", () => {
    expect(handledRatio(2, 2)).toBe("2/2");
    expect(handledRatio(0, 0)).toBe("–");
  });
});
