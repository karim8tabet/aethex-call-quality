// AethexAI webhook receiver (call.ended, recording.ready). UNTESTED against the real API:
// written from their docs because we have no API key. Logic lives in lib/aethex/receiveWebhook.
import { NextResponse } from "next/server";
import type { Json } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { receiveWebhook, type WebhookStore } from "@/lib/aethex/receiveWebhook";

export async function POST(request: Request) {
  // Raw text, not request.json(): the signature is over the exact bytes AethexAI sent.
  const rawBody = await request.text();
  const supabase = createAdminClient();

  const store: WebhookStore = {
    async findOrgId(aethexAgentId) {
      const { data } = await supabase
        .from("agents")
        .select("org_id")
        .eq("aethex_agent_id", aethexAgentId)
        .maybeSingle();
      return data?.org_id ?? null;
    },
    async insertEvent(row) {
      const { error } = await supabase
        .from("webhook_events")
        .insert({ ...row, payload: row.payload as Json });
      if (error?.code === "23505") return { duplicate: true }; // unique violation = retry
      if (error)
        throw new Error(`Couldn't store webhook event: ${error.message}`);
      return { duplicate: false };
    },
  };

  const result = await receiveWebhook(
    {
      rawBody,
      signature: request.headers.get("x-aethex-signature"),
      eventType: request.headers.get("x-aethex-event"),
      secret: process.env.AETHEX_WEBHOOK_SECRET,
    },
    store,
  );
  return NextResponse.json(result.body, { status: result.status });
}
