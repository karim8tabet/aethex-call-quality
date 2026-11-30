import { describe, expect, it } from "vitest";
import { minuteTicks, seekTarget, toPercent } from "./timeline";
describe("timeline helpers", () => {
  it("clamps percentages", () => {
    expect(toPercent(50, 100)).toBe(50);
    expect(toPercent(-2, 10)).toBe(0);
    expect(toPercent(12, 10)).toBe(100);
    expect(toPercent(2, 0)).toBe(0);
  });
  it("creates minute ticks through duration", () => {
    expect(minuteTicks(125)).toEqual([0, 60, 120]);
    expect(minuteTicks(0)).toEqual([0]);
  });
  it("seeks one second early", () => {
    expect(seekTarget(42)).toBe(41);
    expect(seekTarget(0)).toBe(0);
  });
});
