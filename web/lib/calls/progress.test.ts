import { describe, expect, it } from "vitest";
import {
  buildSeries,
  estimateCredits,
  niceMax,
  yScale,
  type RunInput,
} from "./progress";

const run = (overrides: Partial<RunInput> = {}): RunInput => ({
  id: "c1",
  recorded_at: "2026-11-30T12:00:00Z",
  status: "analyzed",
  agentName: "Aya",
  versionNumber: 1,
  p90: 2.9,
  interruptionsTotal: 2,
  interruptionsHandled: 1,
  ...overrides,
});

describe("progress helpers", () => {
  it("estimates voice credits", () => {
    expect(estimateCredits(80.96)).toBe(5397);
    expect(estimateCredits(60)).toBe(4000);
    expect(estimateCredits(null)).toBeNull();
  });
  it("groups runs by agent version, sorts points, and skips other statuses", () => {
    const series = buildSeries([
      run({ id: "later", recorded_at: "2026-11-30T13:00:00Z" }),
      run({ id: "ignored", status: "processing" }),
      run({ id: "other", agentName: "Bo", versionNumber: 2 }),
      run({
        id: "earlier",
        recorded_at: "2026-11-30T11:00:00Z",
        interruptionsTotal: 0,
      }),
    ]);
    expect(series.map((item) => item.label)).toEqual(["Aya · v1", "Bo · v2"]);
    expect(series[0].points.map((point) => point.callId)).toEqual([
      "earlier",
      "later",
    ]);
    expect(series[0].points[0].handledPct).toBeNull();
    expect(series[0].points[1].handledPct).toBe(50);
  });
  it("scales values and picks a padded maximum", () => {
    expect(yScale(5, 10, 100)).toBe(50);
    expect(yScale(5, 0, 100)).toBe(100);
    expect(niceMax([2.9, null, 4], 5)).toBe(4.4);
    expect(niceMax([null], 5)).toBe(5);
  });
});
