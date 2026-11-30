// UNTESTED against the real AethexAI API (no API key). Written only from their webhook docs:
// header `X-Aethex-Signature: t=<unix seconds>,v1=<hex>`, where v1 is HMAC-SHA256 of
// "<t>.<raw body>" with the webhook secret, and requests older than 300 s must be rejected.
import { createHmac, timingSafeEqual } from "node:crypto";

export const MAX_AGE_S = 300;

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: "malformed" | "expired" | "bad_signature" };

export function verifyWebhook(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  nowS: number = Math.floor(Date.now() / 1000),
): VerifyResult {
  // Header looks like "t=1800000000,v1=abc123"; keep every v1 in case several are sent.
  const parts = (signatureHeader ?? "")
    .split(",")
    .map((part) => part.trim().split("="));
  const t = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts
    .filter(([key]) => key === "v1")
    .map(([, value]) => value ?? "");
  if (!t || !/^\d+$/.test(t) || signatures.length === 0)
    return { ok: false, reason: "malformed" };
  if (signatures.some((s) => !/^[0-9a-f]+$/i.test(s)))
    return { ok: false, reason: "malformed" };

  // Old (or far-future) timestamps are refused so a captured request can't be replayed later.
  if (Math.abs(nowS - Number(t)) > MAX_AGE_S)
    return { ok: false, reason: "expired" };

  // The signature covers the exact bytes received, which is why the route reads raw text.
  const expected = createHmac("sha256", secret)
    .update(`${t}.${rawBody}`)
    .digest();
  const matches = signatures.some((s) => {
    const given = Buffer.from(s, "hex");
    // timingSafeEqual takes the same time whatever the input, so timing leaks nothing.
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  return matches ? { ok: true } : { ok: false, reason: "bad_signature" };
}
