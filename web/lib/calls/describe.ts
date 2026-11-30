import { formatTime } from "./format";

type EventDescription = {
  type: string;
  at_s: number;
  value_s: number | null;
  details: unknown;
};
type Details = Record<string, unknown>;

function readDetails(value: unknown): Details {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Details)
    : {};
}

function decimal(value: number): string {
  return value.toFixed(1);
}

// Same sentences as analyzer/app/describe.py, so the CLI and the dashboard read alike.
export function describeEvent(event: EventDescription): string {
  const time = formatTime(event.at_s);
  const details = readDetails(event.details);
  if (event.type === "reply") {
    if (details.issue === "no_reply")
      return `${time} no reply: caller spoke again before the agent answered`;
    const delay = event.value_s || 0;
    if (details.issue === "slow_reply")
      return `${time} slow reply: agent took ${decimal(delay)} s`;
    return `${time} agent replied after ${decimal(delay)} s`;
  }
  if (event.type === "interruption") {
    const duration = event.value_s || 0;
    if (details.issue === "ignored_interruption")
      return `${time} caller interrupted, agent kept talking ${decimal(duration)} s`;
    return `${time} caller interrupted, agent stopped after ${decimal(duration)} s`;
  }
  const languages = `${String(details.from ?? "")} → ${String(details.to ?? "")}`;
  if (details.reason === "no_agent_reply")
    return `${time} caller switched ${languages}, agent never replied`;
  if (details.issue === "missed_language_switch")
    return `${time} caller switched ${languages}, agent did not follow`;
  return `${time} caller switched ${languages}, agent followed`;
}
