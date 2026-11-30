export const CREDITS_PER_MINUTE = 4000;

export function estimateCredits(durationS: number | null): number | null {
  return durationS === null
    ? null
    : Math.round((durationS / 60) * CREDITS_PER_MINUTE);
}

export type RunInput = {
  id: string;
  recorded_at: string;
  status: string;
  agentName: string;
  versionNumber: number;
  p90: number | null;
  interruptionsTotal: number;
  interruptionsHandled: number;
};

export type Point = {
  callId: string;
  recordedAt: string;
  p90: number | null;
  handledPct: number | null;
};

export type Series = { key: string; label: string; points: Point[] };

export function buildSeries(runs: RunInput[]): Series[] {
  const grouped = new Map<string, Series>();
  for (const run of runs) {
    if (run.status !== "analyzed") continue;
    const key = `${run.agentName}-v${run.versionNumber}`;
    let series = grouped.get(key);
    if (!series) {
      series = {
        key,
        label: `${run.agentName} · v${run.versionNumber}`,
        points: [],
      };
      grouped.set(key, series);
    }
    series.points.push({
      callId: run.id,
      recordedAt: run.recorded_at,
      p90: run.p90,
      handledPct:
        run.interruptionsTotal === 0
          ? null
          : Math.round(
              (run.interruptionsHandled / run.interruptionsTotal) * 100,
            ),
    });
  }
  return [...grouped.values()]
    .map((series) => ({
      ...series,
      points: series.points.sort(
        (a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt),
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function yScale(value: number, max: number, height: number): number {
  return max <= 0 ? height : height - (value / max) * height;
}

export function niceMax(values: (number | null)[], fallback: number): number {
  const present = values.filter((value): value is number => value !== null);
  return present.length === 0
    ? fallback
    : Math.ceil(Math.max(...present) * 1.1 * 10) / 10;
}
