import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signature des webhooks SasPay (doc : docs.saspay.me/api-reference/webhooks) :
 *  - en-têtes X-Webhook-Signature (HMAC-SHA256 hex minuscule), X-Webhook-Timestamp (secondes Unix),
 *    X-Webhook-Event ;
 *  - chaîne signée = `${timestamp}.${corps BRUT}` avec le « signing secret » du webhook
 *    (SASPAY_WEBHOOK_SECRET) ;
 *  - rejet si |maintenant − timestamp| > 300 s ; comparaison en temps constant.
 */
export const SASPAY_SIGNATURE_HEADER = "x-webhook-signature";
export const SASPAY_TIMESTAMP_HEADER = "x-webhook-timestamp";
export const SASPAY_EVENT_HEADER = "x-webhook-event";
export const SASPAY_TOLERANCE_SECONDS = 300;

export function computeSasPaySignature(timestamp: string, rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}

export type SignatureCheck =
  | { ok: true }
  | { ok: false; reason: "missing" | "timestamp_invalid" | "timestamp_expired" | "signature_mismatch" };

export function verifySasPaySignature(params: {
  rawBody: string;
  signature: string | null | undefined;
  timestamp: string | null | undefined;
  secret: string | null | undefined;
  nowSeconds?: number;
}): SignatureCheck {
  const { rawBody, signature, timestamp, secret } = params;
  if (!signature || !timestamp || !secret) return { ok: false, reason: "missing" };
  if (!/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: "timestamp_invalid" };
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > SASPAY_TOLERANCE_SECONDS) return { ok: false, reason: "timestamp_expired" };
  const expected = Buffer.from(computeSasPaySignature(timestamp, rawBody, secret), "utf8");
  const received = Buffer.from(signature.trim().toLowerCase(), "utf8");
  if (expected.length !== received.length) return { ok: false, reason: "signature_mismatch" };
  return timingSafeEqual(expected, received) ? { ok: true } : { ok: false, reason: "signature_mismatch" };
}
