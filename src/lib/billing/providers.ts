/**
 * Prestataires de paiement de l'abonnement SaaS de l'école.
 *  - SasPayProvider : page de paiement hébergée SasPay (Mobile Money), en XAF.
 *    Doc : docs.saspay.me (POST /checkout-sessions/, GET /checkout-sessions/{id}/status/,
 *    GET /checkout-sessions/{id}/, GET /payments/{payment_id}/verify/).
 *  - TestProvider : sans clés, active l'offre via une page de confirmation
 *    (« Mode test — aucun paiement réel »). Désactivé en production sauf BILLING_ALLOW_TEST_MODE=true.
 *
 * Les paiements de pension des élèves ne passent PAS par ici : ils sont saisis à la main par l'économat.
 */

export type CheckoutInput = {
  reference: string;
  amount: number;
  description: string;
  returnUrl: string;
  customer: { name: string; email: string; phone?: string | null };
  metadata: Record<string, string>;
};

export type CheckoutResult = { redirectUrl: string; sessionId: string | null };

/** Résultat d'une vérification côté serveur auprès du prestataire. */
export type SessionOutcome = {
  state: "paid" | "pending" | "failed";
  /** Statut brut de la session (PENDING, PAID, EXPIRED, CANCELLED). */
  sessionStatus: string | null;
  transactionId: string | null;
  /** Montant de la session (FCFA). */
  sessionAmount: number | null;
  currency: string | null;
  /** Montant réellement débité au payeur (debited_amount / charged). */
  charged: number | null;
  /** Montant net reçu (net_amount). */
  netAmount: number | null;
};

export interface BillingProvider {
  id: "saspay" | "test";
  label: string;
  isTest: boolean;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  getSessionOutcome(sessionId: string): Promise<SessionOutcome>;
}

const SASPAY_BASE = {
  sandbox: "https://sandbox-api.saspay.me/api/v1",
  live: "https://api.saspay.me/api/v1",
} as const;

/** "25000.00" → 25000 ; null si le format n'est pas un décimal. */
export function parseDecimalAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !/^\d+(\.\d{1,4})?$/.test(value.trim())) return null;
  return Number(value.trim());
}

type Json = Record<string, unknown>;

/** Certaines réponses sont enveloppées ({ success, data, code }), d'autres non : on accepte les deux. */
function unwrap(body: unknown): Json | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Json;
  if (b.data && typeof b.data === "object" && "success" in b) return b.data as Json;
  return b;
}

const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);

export class SasPayProvider implements BillingProvider {
  id = "saspay" as const;
  label = "SasPay (MTN Mobile Money, Orange Money)";
  isTest: boolean;
  private base: string;

  constructor(
    private secretKey: string,
    env: "sandbox" | "live"
  ) {
    this.isTest = env === "sandbox";
    this.base = SASPAY_BASE[env];
  }

  private async request(path: string, init?: RequestInit): Promise<{ status: number; body: Json | null }> {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
      },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    const body = unwrap(await res.json().catch(() => null));
    return { status: res.status, body };
  }

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    const { status, body } = await this.request("/checkout-sessions/", {
      method: "POST",
      body: JSON.stringify({
        amount: input.amount.toFixed(2),
        currency: "XAF",
        description: input.description,
        country: "CM",
        customer_email: input.customer.email,
        customer_name: input.customer.name,
        ...(input.customer.phone ? { customer_phone: input.customer.phone } : {}),
        return_url: input.returnUrl,
        metadata: input.metadata,
      }),
    });
    const checkoutUrl = str(body?.checkout_url);
    const sessionId = str(body?.id);
    if (status !== 201 && status !== 200) {
      const err = body?.error as { message?: string } | undefined;
      throw new Error(`SasPay a refusé la création de la session (${status}) : ${err?.message ?? "réponse invalide"}`);
    }
    if (!checkoutUrl || !sessionId) throw new Error("Réponse SasPay invalide (checkout_url ou id manquant).");
    const url = new URL(checkoutUrl);
    if (url.protocol !== "https:" || !(url.hostname === "saspay.me" || url.hostname.endsWith(".saspay.me"))) {
      throw new Error("URL de paiement SasPay inattendue.");
    }
    return { redirectUrl: url.toString(), sessionId };
  }

  /**
   * Vérification serveur : statut de session (re-vérifié par SasPay auprès de l'opérateur),
   * puis détail de session (montant/devise) et transaction (montant débité / net).
   */
  async getSessionOutcome(sessionId: string): Promise<SessionOutcome> {
    const empty: SessionOutcome = {
      state: "pending",
      sessionStatus: null,
      transactionId: null,
      sessionAmount: null,
      currency: null,
      charged: null,
      netAmount: null,
    };
    const id = encodeURIComponent(sessionId);
    const statusRes = await this.request(`/checkout-sessions/${id}/status/`);
    if (statusRes.status !== 200 || !statusRes.body) return empty;
    const sessionStatus = str(statusRes.body.status);
    const transactionId = str(statusRes.body.transaction_id);
    const transactionStatus = str(statusRes.body.transaction_status);

    if (sessionStatus === "EXPIRED" || sessionStatus === "CANCELLED" || transactionStatus === "FAILED" || transactionStatus === "CANCELLED") {
      return { ...empty, state: "failed", sessionStatus, transactionId };
    }
    if (sessionStatus !== "PAID" || transactionStatus !== "SUCCESS" || !transactionId) {
      return { ...empty, sessionStatus, transactionId };
    }

    const [detail, verify] = await Promise.all([
      this.request(`/checkout-sessions/${id}/`),
      this.request(`/payments/${encodeURIComponent(transactionId)}/verify/`),
    ]);
    const verifiedStatus = str(verify.body?.status);
    return {
      state: verify.status === 200 && verifiedStatus === "SUCCESS" ? "paid" : "pending",
      sessionStatus,
      transactionId,
      sessionAmount: parseDecimalAmount(detail.body?.amount),
      currency: str(verify.body?.currency) ?? str(detail.body?.currency),
      charged: parseDecimalAmount(verify.body?.debited_amount ?? verify.body?.charged),
      netAmount: parseDecimalAmount(verify.body?.net_amount),
    };
  }
}

export class TestProvider implements BillingProvider {
  id = "test" as const;
  label = "Mode test — aucun paiement réel";
  isTest = true;

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    return { redirectUrl: `/gestion/abonnement/test/${encodeURIComponent(input.reference)}`, sessionId: null };
  }

  async getSessionOutcome(): Promise<SessionOutcome> {
    return {
      state: "pending",
      sessionStatus: null,
      transactionId: null,
      sessionAmount: null,
      currency: null,
      charged: null,
      netAmount: null,
    };
  }
}

export function isTestModeAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.BILLING_ALLOW_TEST_MODE === "true";
}

/** SasPay si la clé secrète et le secret de webhook sont présents ; sinon mode test (s'il est autorisé) ; sinon null. */
export function getBillingProvider(): BillingProvider | null {
  const secret = process.env.SASPAY_SECRET_KEY;
  const webhookSecret = process.env.SASPAY_WEBHOOK_SECRET;
  if (secret && webhookSecret) {
    const env = process.env.SASPAY_ENV === "live" ? "live" : "sandbox";
    if (env === "live" && !secret.startsWith("sk_live_")) throw new Error("SASPAY_ENV=live exige une clé sk_live_.");
    if (env === "sandbox" && !secret.startsWith("sk_test_")) throw new Error("SASPAY_ENV=sandbox exige une clé sk_test_.");
    return new SasPayProvider(secret, env);
  }
  if (isTestModeAllowed()) return new TestProvider();
  return null;
}

/**
 * Décision d'activation (pure, testée) : on n'active que si la session est payée, en XAF,
 * pour le montant exact de l'offre, et si le payeur a effectivement été débité d'au moins ce montant.
 */
export function decideActivation(
  outcome: SessionOutcome,
  expectedAmount: number
): "activate" | "fail" | "wait" | "mismatch" {
  if (outcome.state === "failed") return "fail";
  if (outcome.state !== "paid") return "wait";
  const okCurrency = outcome.currency === "XAF";
  const okAmount = outcome.sessionAmount === expectedAmount;
  const okCharged = outcome.charged !== null && outcome.charged >= expectedAmount;
  const okNet = outcome.netAmount !== null && outcome.netAmount > 0;
  return okCurrency && okAmount && okCharged && okNet ? "activate" : "mismatch";
}
