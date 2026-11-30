import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyWebhook } from "./verifyWebhook";

const secret = "whsec_test";
const body = '{"event_id":"evt_1","call_id":"call_1"}';
const now = 1_800_000_000;

function sign(t: number, raw = body, key = secret): string {
  const hex = createHmac("sha256", key).update(`${t}.${raw}`).digest("hex");
  return `t=${t},v1=${hex}`;
}

describe("verifyWebhook", () => {
  it("accepts a correct signature within 300 s", () => {
    expect(verifyWebhook(body, sign(now - 300), secret, now)).toEqual({
      ok: true,
    });
  });

  it("rejects a tampered body", () => {
    const result = verifyWebhook(
      body.replace("call_1", "call_2"),
      sign(now),
      secret,
      now,
    );
    expect(result).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects a signature made with another secret", () => {
    expect(verifyWebhook(body, sign(now, body, "other"), secret, now)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects timestamps more than 300 s old or in the future", () => {
    expect(verifyWebhook(body, sign(now - 301), secret, now)).toEqual({
      ok: false,
      reason: "expired",
    });
    expect(verifyWebhook(body, sign(now + 301), secret, now)).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("rejects missing or malformed headers", () => {
    for (const header of [
      null,
      "",
      "v1=abc",
      `t=${now}`,
      `t=soon,v1=abc`,
      `t=${now},v1=zz`,
    ]) {
      expect(verifyWebhook(body, header, secret, now)).toEqual({
        ok: false,
        reason: "malformed",
      });
    }
  });
});
