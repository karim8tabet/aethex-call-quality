export type TranscriptSegment = {
  start_s: number;
  speaker: string;
  [key: string]: unknown;
};
export function mergeTranscript<T extends TranscriptSegment>(
  segments: readonly T[],
): T[] {
  return [...segments].sort(
    (a, b) =>
      a.start_s - b.start_s ||
      (a.speaker === "caller" ? -1 : b.speaker === "caller" ? 1 : 0),
  );
}
