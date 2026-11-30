import { describe, expect, it } from "vitest";
import { describeEvent } from "./describe";

const event = (type: string, value_s: number | null, details: unknown) => ({
  type,
  at_s: 42,
  value_s,
  details,
});
describe("describeEvent", () => {
  it.each([
    [event("reply", 1.24, {}), "0:42 agent replied after 1.2 s"],
    [
      event("reply", 2.5, { issue: "slow_reply" }),
      "0:42 slow reply: agent took 2.5 s",
    ],
    [
      event("reply", null, { issue: "no_reply" }),
      "0:42 no reply: caller spoke again before the agent answered",
    ],
    [
      event("interruption", 1, {}),
      "0:42 caller interrupted, agent stopped after 1.0 s",
    ],
    [
      event("interruption", 5.1, { issue: "ignored_interruption" }),
      "0:42 caller interrupted, agent kept talking 5.1 s",
    ],
    [
      event("language_switch", null, { from: "en", to: "fr" }),
      "0:42 caller switched en → fr, agent followed",
    ],
    [
      event("language_switch", null, {
        from: "en",
        to: "fr",
        issue: "missed_language_switch",
      }),
      "0:42 caller switched en → fr, agent did not follow",
    ],
    [
      event("language_switch", null, {
        from: "en",
        to: "fr",
        reason: "no_agent_reply",
      }),
      "0:42 caller switched en → fr, agent never replied",
    ],
    [
      event("other", null, "invalid"),
      "0:42 caller switched  → , agent followed",
    ],
  ])("describes event", (input, expected) =>
    expect(describeEvent(input)).toBe(expected),
  );
});
