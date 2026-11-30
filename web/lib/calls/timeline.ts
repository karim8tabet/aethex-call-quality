export function toPercent(t: number, duration: number): number {
  if (duration <= 0) return 0;
  return Math.min(100, Math.max(0, (t / duration) * 100));
}

export function minuteTicks(duration: number): number[] {
  const ticks: number[] = [];
  for (let tick = 0; tick <= duration; tick += 60) ticks.push(tick);
  return ticks;
}

export function seekTarget(at_s: number): number {
  return Math.max(0, at_s - 1);
}
