import { NextResponse, after } from "next/server";
import { getBillingProvider } from "@/lib/billing/providers";
import {
  SASPAY_SIGNATURE_HEADER,
  SASPAY_TIMESTAMP_HEADER,
  verifySasPaySignature,
} from "@/lib/billing/signature";
import { reconcileFromWebhook } from "@/lib/billing/subscription";

const HANDLED = new Set(["transaction.success", "transaction.failed", "transaction.cancelled"]);

/**
 * Webhook SasPay (configuré dans le tableau de bord SasPay : URL /api/billing/webhook,
 * événements transaction.success / transaction.failed / transaction.cancelled).
 * 1. signature HMAC + horodatage vérifiés sur le corps BRUT ;
 * 2. réponse 2xx immédiate ;
 * 3. la décision d'activation vient d'une vérification serveur (GET /checkout-sessions/{id}/status/ …),
 *    jamais du contenu du webhook seul — traitement idempotent.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const check = verifySasPaySignature({
    rawBody,
    signature: req.headers.get(SASPAY_SIGNATURE_HEADER),
    timestamp: req.headers.get(SASPAY_TIMESTAMP_HEADER),
    secret: process.env.SASPAY_WEBHOOK_SECRET,
  });
  if (!check.ok) {
    return NextResponse.json({ error: "Signature invalide." }, { status: 401 });
  }

  let payload: { event?: unknown; data?: { id?: unknown } } | null = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
  }
  const event = typeof payload?.event === "string" ? payload.event : "";
  if (!HANDLED.has(event)) return NextResponse.json({ received: true, ignored: event || "unknown" });

  const provider = getBillingProvider();
  if (!provider || provider.id !== "saspay") return NextResponse.json({ received: true, ignored: "provider" });

  const transactionId = typeof payload?.data?.id === "string" ? payload.data.id.slice(0, 100) : null;
  after(async () => {
    try {
      await reconcileFromWebhook(transactionId, provider);
    } catch (error) {
      console.error("[billing:webhook] réconciliation impossible", error);
    }
  });
  return NextResponse.json({ received: true });
}
