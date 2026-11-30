export function formatTime(seconds: number): string {
  const wholeSeconds = Math.trunc(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  return `${minutes}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

export function formatSeconds(value: number | null): string {
  return value === null ? "–" : `${value.toFixed(1)} s`;
}

// Pages render on the server (UTC on Vercel), so a plain toLocaleString() would show
// 17:07 for a call made at 12:07. Show times in the call centre's zone instead.
const CALL_CENTRE_TIME_ZONE = "America/Toronto";

export function formatRecordedAt(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: CALL_CENTRE_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function handledRatio(handled: number, total: number): string {
  return total === 0 ? "–" : `${handled}/${total}`;
}
