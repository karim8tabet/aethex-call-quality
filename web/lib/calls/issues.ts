export type IssueKind =
  "slow_reply" | "no_reply" | "ignored_interruption" | "missed_language_switch";
export const ISSUE_LABELS: Record<IssueKind, string> = {
  slow_reply: "Slow reply",
  no_reply: "No reply",
  ignored_interruption: "Ignored interruption",
  missed_language_switch: "Missed language switch (experimental)",
};
const kinds = Object.keys(ISSUE_LABELS) as IssueKind[];

export function issueKind(event: {
  details: unknown;
  ok: boolean;
}): IssueKind | null {
  if (
    event.ok ||
    event.details === null ||
    typeof event.details !== "object" ||
    Array.isArray(event.details)
  )
    return null;
  const issue = (event.details as Record<string, unknown>).issue;
  return typeof issue === "string" && kinds.includes(issue as IssueKind)
    ? (issue as IssueKind)
    : null;
}

export function countIssues(
  events: { details: unknown; ok: boolean }[],
): Record<IssueKind, number> {
  const counts: Record<IssueKind, number> = {
    slow_reply: 0,
    no_reply: 0,
    ignored_interruption: 0,
    missed_language_switch: 0,
  };
  for (const event of events) {
    const kind = issueKind(event);
    if (kind) counts[kind] += 1;
  }
  return counts;
}
