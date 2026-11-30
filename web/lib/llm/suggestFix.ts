import { z } from "zod";
import type { IssueKind } from "@/lib/calls/issues";

// The only file that talks to Groq. Server-only: it reads GROQ_API_KEY, which must never
// reach the browser. Proposals may only use AethexAI agent settings from their docs.

// The docs list these as example llm_model names (the real list needs GET /api/v1/models).
export const ALLOWED_LLM_MODELS = [
  "aethex-default",
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4.1",
  "claude-sonnet-4-6",
  "claude-haiku-4-5",
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "llama-3.3-70b",
  "grok-4",
  "mistral-large",
  "deepseek-v3",
] as const;

export const GROQ_MODEL = "openai/gpt-oss-20b";
export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const nullableText = z.string().min(1).nullable();
const modelSchema = z.enum(ALLOWED_LLM_MODELS).nullable();

// Checked twice on purpose: Groq's strict JSON mode shapes the answer, and zod re-checks it
// here because we never trust model output (e.g. an invented setting or temperature 3).
export const proposalSchema = z
  .object({
    changes: z
      .object({
        system_prompt: nullableText,
        first_message: nullableText,
        temperature: z.number().min(0).max(2).nullable(),
        max_tokens: z.number().int().positive().nullable(),
        llm_model: modelSchema,
      })
      .strict(),
    rationale: z.string().min(1),
    addresses: z.array(
      z.enum([
        "slow_reply",
        "no_reply",
        "ignored_interruption",
        "missed_language_switch",
      ]),
    ),
  })
  .strict();

export const proposalJsonSchema = {
  type: "object",
  properties: {
    changes: {
      type: "object",
      properties: {
        system_prompt: { type: ["string", "null"] },
        first_message: { type: ["string", "null"] },
        temperature: { type: ["number", "null"], minimum: 0, maximum: 2 },
        max_tokens: { type: ["integer", "null"], minimum: 1 },
        llm_model: {
          type: ["string", "null"],
          enum: [...ALLOWED_LLM_MODELS, null],
        },
      },
      required: [
        "system_prompt",
        "first_message",
        "temperature",
        "max_tokens",
        "llm_model",
      ],
      additionalProperties: false,
    },
    rationale: { type: "string", minLength: 1 },
    addresses: {
      type: "array",
      items: {
        type: "string",
        enum: [
          "slow_reply",
          "no_reply",
          "ignored_interruption",
          "missed_language_switch",
        ],
      },
    },
  },
  required: ["changes", "rationale", "addresses"],
  additionalProperties: false,
} as const;

export type FixInput = {
  agentName: string;
  currentConfig: Record<string, unknown>;
  metrics: {
    avg_reply_delay_s: number | null;
    p90_reply_delay_s: number | null;
    interruptions_total: number;
    interruptions_handled: number;
  } | null;
  issues: string[];
  transcript: string[];
};

export function buildMessages(
  input: FixInput,
): { role: "system" | "user"; content: string }[] {
  const system = [
    "You are reviewing a voice agent for a call-centre manager.",
    "Propose the smallest change that fixes the listed issues.",
    "You may only change system_prompt, first_message, temperature, max_tokens, and llm_model. Use null for unchanged values.",
    "There is no interruption setting (no barge-in, endpointing, or VAD setting); address interruptions through prompt instructions such as short answers and stopping to listen when the caller speaks, or through the model.",
    "If the current system_prompt is unknown because the config is empty, write a complete short prompt for a demo voice agent.",
    "Answer only with JSON.",
  ].join(" ");
  const transcript = input.transcript.join("\n");
  const suffix = "…(truncated)";
  const cappedTranscript =
    transcript.length > 6000
      ? `${transcript.slice(0, 6000 - suffix.length)}${suffix}`
      : transcript;
  const numberedIssues = input.issues
    .map((issue, index) => `${index + 1}. ${issue}`)
    .join("\n");
  const currentConfig = Object.keys(input.currentConfig).length
    ? JSON.stringify(input.currentConfig, null, 2)
    : "unknown (website demo agent)";
  const user = [
    `Agent name: ${input.agentName}`,
    `Metrics: ${JSON.stringify(input.metrics)}`,
    `Issues:\n${numberedIssues}`,
    `Current config: ${currentConfig}`,
    `Transcript:\n${cappedTranscript}`,
  ].join("\n\n");
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

export class FixError extends Error {}

export async function suggestFix(
  input: FixInput,
  fetchFn: typeof fetch = fetch,
): Promise<{
  proposedConfig: Record<string, unknown>;
  rationale: string;
  addresses: IssueKind[];
  model: string;
}> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new FixError("GROQ_API_KEY is not set in web/.env.local");
  }

  const response = await fetchFn(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: buildMessages(input),
      temperature: 0.2,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "agent_fix_proposal",
          strict: true,
          schema: proposalJsonSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new FixError(`Groq request failed (${response.status})`);
  }

  try {
    const body = (await response.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("Missing content");
    const parsed = proposalSchema.safeParse(JSON.parse(content));
    if (!parsed.success) throw new Error("Schema mismatch");
    // null means "leave this setting as it is", so only non-null changes are applied.
    const proposedConfig = { ...input.currentConfig };
    for (const [field, value] of Object.entries(parsed.data.changes)) {
      if (value !== null) proposedConfig[field] = value;
    }
    return {
      proposedConfig,
      rationale: parsed.data.rationale,
      addresses: parsed.data.addresses,
      model: GROQ_MODEL,
    };
  } catch {
    throw new FixError("The model returned an invalid proposal");
  }
}
