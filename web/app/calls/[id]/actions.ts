"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { describeEvent } from "@/lib/calls/describe";
import { formatTime } from "@/lib/calls/format";
import { issueKind } from "@/lib/calls/issues";
import { FixError, suggestFix } from "@/lib/llm/suggestFix";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

export type FixState = { error: string | null };

const uuidSchema = z.uuid();

function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function suggestFixAction(
  callId: string,
  _prev: FixState,
  _formData: FormData,
): Promise<FixState> {
  void _prev;
  void _formData;
  const parsedCallId = uuidSchema.safeParse(callId);
  if (!parsedCallId.success) return { error: "Invalid call." };

  const supabase = await createClient();
  const { data: call, error: callError } = await supabase
    .from("calls")
    .select(
      "id, org_id, agent_version_id, agent_versions(config, agents(name)), call_metrics(*)",
    )
    .eq("id", parsedCallId.data)
    .maybeSingle();
  if (callError || !call) return { error: "Couldn't load this call." };

  const [
    { data: events, error: eventsError },
    { data: segments, error: segmentsError },
  ] = await Promise.all([
    supabase
      .from("call_events")
      .select("type, at_s, value_s, details, ok")
      .eq("call_id", call.id)
      .order("at_s"),
    supabase
      .from("speech_segments")
      .select("speaker, start_s, text")
      .eq("call_id", call.id)
      .order("start_s"),
  ]);
  if (eventsError || segmentsError)
    return { error: "Couldn't load this call." };

  const issues = (events ?? [])
    .filter((event) => issueKind(event) !== null)
    .map((event) => describeEvent(event));
  if (issues.length === 0) return { error: "This call has no issues to fix." };

  const version = one(call.agent_versions);
  const agent = version ? one(version.agents) : null;
  const metric = one(call.call_metrics);
  const currentConfig = asObject(version?.config);
  let proposal;
  try {
    proposal = await suggestFix({
      agentName: agent?.name ?? "Agent",
      currentConfig,
      metrics: metric
        ? {
            avg_reply_delay_s: metric.avg_reply_delay_s,
            p90_reply_delay_s: metric.p90_reply_delay_s,
            interruptions_total: metric.interruptions_total,
            interruptions_handled: metric.interruptions_handled,
          }
        : null,
      issues,
      transcript: (segments ?? []).map(
        (segment) =>
          `${formatTime(segment.start_s)} ${segment.speaker === "caller" ? "Caller" : "Agent"}: ${segment.text}`,
      ),
    });
  } catch (error) {
    if (error instanceof FixError) return { error: error.message };
    return { error: "Couldn't create a proposal." };
  }

  // Saved with the signed-in user's client, so RLS decides: viewers are refused (42501).
  const { error: insertError } = await supabase.from("fix_proposals").insert({
    org_id: call.org_id,
    agent_version_id: call.agent_version_id,
    call_ids: [call.id],
    current_config: currentConfig as Json,
    proposed_config: proposal.proposedConfig as Json,
    rationale: proposal.rationale,
    model: proposal.model,
  });
  if (insertError?.code === "42501") {
    return { error: "Only owners and admins can create proposals." };
  }
  if (insertError) return { error: "Couldn't save the proposal." };

  revalidatePath(`/calls/${call.id}`);
  return { error: null };
}

export async function rejectProposalAction(formData: FormData): Promise<void> {
  const proposalId = uuidSchema.safeParse(formData.get("proposalId"));
  const callId = uuidSchema.safeParse(formData.get("callId"));
  if (!proposalId.success || !callId.success) return;

  const supabase = await createClient();
  await supabase
    .from("fix_proposals")
    .update({ status: "rejected" })
    .eq("id", proposalId.data);
  revalidatePath(`/calls/${callId.data}`);
}
