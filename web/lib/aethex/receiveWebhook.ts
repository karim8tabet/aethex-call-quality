// UNTESTED against the real AethexAI API. Handles one webhook delivery: verify, then store.
// The database is passed in (WebhookStore) so this logic can be tested without Supabase.
import { verifyWebhook } from "./verifyWebhook";

export type WebhookRow = {
  event_id: string;
  org_id: string | null;
  event_type: string;
  payload: Record<string, unknown>;
};

export type WebhookStore = {
  findOrgId(aethexAgentId: string): Promise<string | null>;
  // duplicate = an event with this event_id is already stored.
  insertEvent(row: WebhookRow): Promise<{ duplicate: boolean }>;
};

export type WebhookResponse = { status: number; body: Record<string, unknown> };

export async function receiveWebhook(
  request: {
    rawBody: string;
    signature: string | null;
    eventType: string | null;
    secret: string | undefined;
    now?: number;
  },
  store: WebhookStore,
): Promise<WebhookResponse> {
  if (!request.secret)
    return { status: 500, body: { error: "webhook secret not configured" } };

  const check = verifyWebhook(
    request.rawBody,
    request.signature,
    request.secret,
    request.now,
  );
  if (!check.ok) return { status: 401, body: { error: check.reason } };

  let payload: unknown;
  try {
    payload = JSON.parse(request.rawBody);
  } catch {
    return { status: 400, body: { error: "body is not JSON" } };
  }
  if (
    payload === null ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return { status: 400, body: { error: "body is not a JSON object" } };
  }
  const event = payload as Record<string, unknown>;
  if (typeof event.event_id !== "string" || event.event_id === "") {
    return { status: 400, body: { error: "missing event_id" } };
  }

  // The docs put agent_id in call.ended; map it to our org via agents.aethex_agent_id.
  // Unknown agents are still stored (org_id null) so nothing is silently lost.
  const orgId =
    typeof event.agent_id === "string"
      ? await store.findOrgId(event.agent_id)
      : null;

  // Delivery is at-least-once: the event_id primary key makes a retry a no-op, and we still
  // answer 200 so AethexAI stops retrying.
  const { duplicate } = await store.insertEvent({
    event_id: event.event_id,
    org_id: orgId,
    event_type: request.eventType ?? "unknown",
    payload: event,
  });
  return {
    status: 200,
    body: duplicate ? { duplicate: true } : { received: true },
  };
}
