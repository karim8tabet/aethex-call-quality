import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { receiveWebhook, type WebhookStore } from "./receiveWebhook";

const secret = "whsec_test";
const now = 1_800_000_000;
const body = JSON.stringify({
  event_id: "evt_1",
  agent_id: "agent_9",
  call_id: "c1",
});

function headers(raw = body, t = now) {
  const hex = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return { signature: `t=${t},v1=${hex}`, eventType: "call.ended" };
}

function fakeStore(
  insertResult: { duplicate: boolean } = { duplicate: false },
): WebhookStore {
  return {
    findOrgId: vi.fn(async () => "org-1"),
    insertEvent: vi.fn(async () => insertResult),
  };
}

describe("receiveWebhook", () => {
  it("stores a correctly signed event with its org", async () => {
    const store = fakeStore();
    const result = await receiveWebhook(
      { rawBody: body, ...headers(), secret, now },
      store,
    );
    expect(result).toEqual({ status: 200, body: { received: true } });
    expect(store.findOrgId).toHaveBeenCalledWith("agent_9");
    expect(store.insertEvent).toHaveBeenCalledWith({
      event_id: "evt_1",
      org_id: "org-1",
      event_type: "call.ended",
      payload: JSON.parse(body),
    });
  });

  it("answers 200 for a duplicate so AethexAI stops retrying", async () => {
    const store = fakeStore({ duplicate: true });
    const result = await receiveWebhook(
      { rawBody: body, ...headers(), secret, now },
      store,
    );
    expect(result).toEqual({ status: 200, body: { duplicate: true } });
  });

  it("refuses bad signatures without touching the database", async () => {
    const store = fakeStore();
    const tampered = body.replace("c1", "c2");
    const result = await receiveWebhook(
      { rawBody: tampered, ...headers(), secret, now },
      store,
    );
    expect(result.status).toBe(401);
    expect(store.insertEvent).not.toHaveBeenCalled();
  });

  it("is a server error when the secret is not configured", async () => {
    const result = await receiveWebhook(
      { rawBody: body, ...headers(), secret: undefined, now },
      fakeStore(),
    );
    expect(result.status).toBe(500);
  });

  it("rejects signed bodies that are not JSON or have no event_id", async () => {
    for (const raw of ["not json", JSON.stringify({ call_id: "c1" })]) {
      const result = await receiveWebhook(
        { rawBody: raw, ...headers(raw), secret, now },
        fakeStore(),
      );
      expect(result.status).toBe(400);
    }
  });

  it("stores events from unknown agents without an org", async () => {
    const store = fakeStore();
    store.findOrgId = vi.fn(async () => null);
    await receiveWebhook({ rawBody: body, ...headers(), secret, now }, store);
    expect(store.insertEvent).toHaveBeenCalledWith(
      expect.objectContaining({ org_id: null }),
    );
  });
});
