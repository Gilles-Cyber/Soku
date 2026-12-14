import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeSasPaySignature, verifySasPaySignature } from "@/lib/billing/signature";
import { decideActivation, parseDecimalAmount, type BillingProvider, type SessionOutcome } from "@/lib/billing/providers";
import { markSubscriptionPaid, reconcileSubscriptionPayment } from "@/lib/billing/subscription";
import { prisma } from "@/lib/prisma";

const SECRET = "whsec_test_123";
const body = JSON.stringify({ event: "transaction.success", data: { id: "trx-1", charged: "25375.00", net_amount: "25000.00" } });

describe("signature des webhooks SasPay", () => {
  const now = 1_800_000_000;
  const ts = String(now);
  it("accepte une signature valide (HMAC-SHA256 de `timestamp.corps`)", () => {
    const sig = computeSasPaySignature(ts, body, SECRET);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(verifySasPaySignature({ rawBody: body, signature: sig, timestamp: ts, secret: SECRET, nowSeconds: now })).toEqual({ ok: true });
    expect(verifySasPaySignature({ rawBody: body, signature: sig.toUpperCase(), timestamp: ts, secret: SECRET, nowSeconds: now }).ok).toBe(true);
  });
  it("refuse un corps modifié, un mauvais secret ou une signature tronquée", () => {
    const sig = computeSasPaySignature(ts, body, SECRET);
    expect(verifySasPaySignature({ rawBody: body + " ", signature: sig, timestamp: ts, secret: SECRET, nowSeconds: now })).toEqual({ ok: false, reason: "signature_mismatch" });
    expect(verifySasPaySignature({ rawBody: body, signature: sig, timestamp: ts, secret: "autre", nowSeconds: now }).ok).toBe(false);
    expect(verifySasPaySignature({ rawBody: body, signature: sig.slice(0, 10), timestamp: ts, secret: SECRET, nowSeconds: now }).ok).toBe(false);
    expect(verifySasPaySignature({ rawBody: body, signature: null, timestamp: ts, secret: SECRET, nowSeconds: now })).toEqual({ ok: false, reason: "missing" });
  });
  it("refuse un horodatage expiré (> 300 s) ou invalide", () => {
    const old = String(now - 301);
    const sig = computeSasPaySignature(old, body, SECRET);
    expect(verifySasPaySignature({ rawBody: body, signature: sig, timestamp: old, secret: SECRET, nowSeconds: now })).toEqual({ ok: false, reason: "timestamp_expired" });
    const within = String(now - 299);
    expect(verifySasPaySignature({ rawBody: body, signature: computeSasPaySignature(within, body, SECRET), timestamp: within, secret: SECRET, nowSeconds: now }).ok).toBe(true);
    expect(verifySasPaySignature({ rawBody: body, signature: sig, timestamp: "abc", secret: SECRET, nowSeconds: now })).toEqual({ ok: false, reason: "timestamp_invalid" });
  });
  it("le signature d'un timestamp ne vaut pas pour un autre (rejeu)", () => {
    const sig = computeSasPaySignature(ts, body, SECRET);
    const other = String(now + 10);
    expect(verifySasPaySignature({ rawBody: body, signature: sig, timestamp: other, secret: SECRET, nowSeconds: now }).ok).toBe(false);
  });
});

describe("décision d'activation", () => {
  const paid: SessionOutcome = {
    state: "paid",
    sessionStatus: "PAID",
    transactionId: "t",
    sessionAmount: 25000,
    currency: "XAF",
    charged: 25375,
    netAmount: 25000,
  };
  it("active seulement si payé, XAF, montant exact et débit suffisant", () => {
    expect(decideActivation(paid, 25000)).toBe("activate");
    expect(decideActivation({ ...paid, charged: 25000, netAmount: 24625 }, 25000)).toBe("activate"); // DEDUCTED
    expect(decideActivation({ ...paid, currency: "XOF" }, 25000)).toBe("mismatch");
    expect(decideActivation({ ...paid, sessionAmount: 100 }, 25000)).toBe("mismatch");
    expect(decideActivation({ ...paid, charged: 24000 }, 25000)).toBe("mismatch");
    expect(decideActivation({ ...paid, state: "pending" }, 25000)).toBe("wait");
    expect(decideActivation({ ...paid, state: "failed" }, 25000)).toBe("fail");
  });
  it("montants décimaux", () => {
    expect(parseDecimalAmount("25000.00")).toBe(25000);
    expect(parseDecimalAmount("abc")).toBeNull();
    expect(parseDecimalAmount(null)).toBeNull();
  });
});

// ---------- Base locale : activation idempotente ----------

const SCHOOL = "test-billing-school";

function fakeProvider(outcome: Partial<SessionOutcome>): BillingProvider & { calls: number } {
  const p = {
    id: "saspay" as const,
    label: "fake",
    isTest: true,
    calls: 0,
    async createCheckout() {
      return { redirectUrl: "https://pay.saspay.me/x", sessionId: "s" };
    },
    async getSessionOutcome(): Promise<SessionOutcome> {
      p.calls++;
      return {
        state: "pending",
        sessionStatus: null,
        transactionId: null,
        sessionAmount: null,
        currency: null,
        charged: null,
        netAmount: null,
        ...outcome,
      };
    },
  };
  return p;
}

async function newPayment(suffix: string) {
  return prisma.subscriptionPayment.create({
    data: {
      schoolId: SCHOOL,
      plan: "ETABLISSEMENT",
      amount: 25000,
      reference: `TEST-${suffix}-${Date.now()}`,
      provider: "saspay",
      providerSessionId: `sess-${suffix}-${Date.now()}`,
      createdById: "test",
    },
  });
}

describe("abonnement : activation idempotente (base locale)", () => {
  beforeAll(async () => {
    await prisma.school.deleteMany({ where: { id: SCHOOL } });
    await prisma.school.create({ data: { id: SCHOOL, name: "École test abonnement" } });
  });
  afterAll(async () => {
    await prisma.school.deleteMany({ where: { id: SCHOOL } });
    await prisma.$disconnect();
  });

  it("deux confirmations du même paiement ne prolongent qu'une fois", async () => {
    const payment = await newPayment("idem");
    const now = new Date("2026-12-14T10:00:00Z");
    const first = await markSubscriptionPaid(payment.id, {}, now);
    const second = await markSubscriptionPaid(payment.id, {}, now);
    expect(first.applied).toBe(true);
    expect(second.applied).toBe(false);
    const school = await prisma.school.findUniqueOrThrow({ where: { id: SCHOOL } });
    expect(school.plan).toBe("ETABLISSEMENT");
    expect(school.planExpiresAt?.toISOString()).toBe("2027-01-13T10:00:00.000Z");
  });

  it("réconciliation : session payée et conforme → offre prolongée une seule fois", async () => {
    const before = await prisma.school.findUniqueOrThrow({ where: { id: SCHOOL } });
    const payment = await newPayment("paid");
    const provider = fakeProvider({ state: "paid", sessionStatus: "PAID", transactionId: "trx-9", sessionAmount: 25000, currency: "XAF", charged: 25375, netAmount: 25000 });
    const r1 = await reconcileSubscriptionPayment(payment.id, provider);
    const r2 = await reconcileSubscriptionPayment(payment.id, provider);
    expect(r1.status).toBe("PAID");
    expect(r2.status).toBe("PAID");
    expect(provider.calls).toBe(1); // déjà payé : pas de nouvel appel
    const after = await prisma.school.findUniqueOrThrow({ where: { id: SCHOOL } });
    expect(after.planExpiresAt!.getTime() - before.planExpiresAt!.getTime()).toBe(30 * 24 * 3600 * 1000);
    const stored = await prisma.subscriptionPayment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(stored).toMatchObject({ status: "PAID", chargedAmount: 25375, netAmount: 25000, providerTransactionId: "trx-9" });
  });

  it("page de retour : session annulée/expirée → statut FAILED, aucune prolongation", async () => {
    const before = await prisma.school.findUniqueOrThrow({ where: { id: SCHOOL } });
    const payment = await newPayment("failed");
    const res = await reconcileSubscriptionPayment(payment.id, fakeProvider({ state: "failed", sessionStatus: "CANCELLED" }));
    expect(res.status).toBe("FAILED");
    const after = await prisma.school.findUniqueOrThrow({ where: { id: SCHOOL } });
    expect(after.planExpiresAt?.getTime()).toBe(before.planExpiresAt?.getTime());
    expect((await prisma.subscriptionPayment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("FAILED");
  });

  it("montant inattendu → pas d'activation", async () => {
    const payment = await newPayment("mismatch");
    const res = await reconcileSubscriptionPayment(
      payment.id,
      fakeProvider({ state: "paid", sessionAmount: 100, currency: "XAF", charged: 100, netAmount: 100 })
    );
    expect(res.status).toBe("MISMATCH");
    expect((await prisma.subscriptionPayment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("PENDING");
  });
});
