import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildMessages,
  FixError,
  GROQ_MODEL,
  GROQ_URL,
  suggestFix,
  type FixInput,
} from "./suggestFix";

const input: FixInput = {
  agentName: "Demo agent",
  currentConfig: { temperature: 0.5, system_prompt: "Old prompt" },
  metrics: {
    avg_reply_delay_s: 1.2,
    p90_reply_delay_s: 2.3,
    interruptions_total: 2,
    interruptions_handled: 1,
  },
  issues: ["0:03 slow reply: agent took 4.0 s", "0:12 caller interrupted"],
  transcript: ["0:12 Caller: Please stop", "0:14 Agent: One moment"],
};

const validProposal = {
  changes: {
    system_prompt: "Answer briefly and listen when interrupted.",
    first_message: null,
    temperature: null,
    max_tokens: 300,
    llm_model: null,
  },
  rationale: "Shorter answers help reduce delay.",
  addresses: ["slow_reply", "ignored_interruption"],
};

function fakeFetch(content: string, ok = true, status = 200) {
  return vi.fn(
    async () =>
      ({
        ok,
        status,
        json: async () => ({ choices: [{ message: { content } }] }),
      }) as Response,
  );
}

describe("suggestFix", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
  });

  it("validates and merges only non-null changes", async () => {
    const fetchFn = fakeFetch(JSON.stringify(validProposal));
    const result = await suggestFix(input, fetchFn as typeof fetch);
    expect(result).toEqual({
      proposedConfig: {
        temperature: 0.5,
        system_prompt: "Answer briefly and listen when interrupted.",
        max_tokens: 300,
      },
      rationale: validProposal.rationale,
      addresses: validProposal.addresses,
      model: GROQ_MODEL,
    });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(GROQ_URL);
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer test-key",
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: GROQ_MODEL,
      response_format: {
        type: "json_schema",
        json_schema: { strict: true },
      },
    });
  });

  it.each([
    [
      "extra field",
      { ...validProposal, changes: { ...validProposal.changes, unsafe: true } },
    ],
    [
      "temperature out of range",
      {
        ...validProposal,
        changes: { ...validProposal.changes, temperature: 3 },
      },
    ],
    [
      "fractional max_tokens",
      {
        ...validProposal,
        changes: { ...validProposal.changes, max_tokens: 1.5 },
      },
    ],
    [
      "unknown model",
      {
        ...validProposal,
        changes: { ...validProposal.changes, llm_model: "my-model" },
      },
    ],
  ])("rejects %s", async (_label, proposal) => {
    await expect(
      suggestFix(input, fakeFetch(JSON.stringify(proposal)) as typeof fetch),
    ).rejects.toBeInstanceOf(FixError);
  });

  it("rejects invalid JSON", async () => {
    await expect(
      suggestFix(input, fakeFetch("not JSON") as typeof fetch),
    ).rejects.toThrow("The model returned an invalid proposal");
  });

  it("reports a failed Groq request", async () => {
    await expect(
      suggestFix(input, fakeFetch("{}", false, 429) as typeof fetch),
    ).rejects.toThrow("429");
  });

  it("requires an API key before fetching", async () => {
    delete process.env.GROQ_API_KEY;
    const fetchFn = fakeFetch("");
    await expect(suggestFix(input, fetchFn as typeof fetch)).rejects.toThrow(
      "GROQ_API_KEY is not set in web/.env.local",
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("buildMessages", () => {
  it("includes issues and interruption guidance and caps transcript text", () => {
    const messages = buildMessages({
      ...input,
      currentConfig: {},
      transcript: ["x".repeat(7000)],
    });
    const text = messages.map((message) => message.content).join("\n");
    expect(text).toContain(input.issues[0]);
    expect(text).toContain(input.issues[1]);
    expect(text).toContain("no interruption setting");
    expect(text).toContain("unknown (website demo agent)");
    expect(text).toContain("…(truncated)");
    expect(text.length).toBeLessThan(8000);
  });
});
