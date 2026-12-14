import type { SchoolPlan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { extendExpiry, PLANS } from "@/lib/billing/plans";
import { decideActivation, type BillingProvider, type SessionOutcome } from "@/lib/billing/providers";
import { generateToken } from "@/lib/school/tokens";

/**
 * Marque un paiement d'abonnement comme payé et prolonge l'offre de 30 jours — IDEMPOTENT :
 * la transition PENDING → PAID est conditionnelle (updateMany … where status = PENDING), donc un
 * webhook rejoué, un double retour navigateur ou deux requêtes parallèles ne prolongent qu'une fois.
 */
export async function markSubscriptionPaid(
  paymentId: string,
  amounts: { charged?: number | null; net?: number | null; transactionId?: string | null } = {},
  now: Date = new Date()
): Promise<{ applied: boolean; periodEnd: Date | null }> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.subscriptionPayment.updateMany({
      where: { id: paymentId, status: "PENDING" },
      data: {
        status: "PAID",
        paidAt: now,
        chargedAmount: amounts.charged ?? undefined,
        netAmount: amounts.net ?? undefined,
        providerTransactionId: amounts.transactionId ?? undefined,
      },
    });
    if (updated.count === 0) {
      const existing = await tx.subscriptionPayment.findUnique({ where: { id: paymentId } });
      return { applied: false, periodEnd: existing?.periodEnd ?? null };
    }
    const payment = await tx.subscriptionPayment.findUniqueOrThrow({ where: { id: paymentId } });
    const school = await tx.school.findUniqueOrThrow({ where: { id: payment.schoolId } });
    // Même offre : +30 jours après l'échéance en cours ; changement d'offre : 30 jours à partir d'aujourd'hui.
    const current = school.plan === payment.plan ? school.planExpiresAt : null;
    const periodEnd = extendExpiry(current, now);
    await tx.school.update({ where: { id: school.id }, data: { plan: payment.plan, planExpiresAt: periodEnd } });
    await tx.subscriptionPayment.update({ where: { id: payment.id }, data: { periodEnd } });
    return { applied: true, periodEnd };
  });
}

export async function markSubscriptionFailed(paymentId: string) {
  await prisma.subscriptionPayment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: { status: "FAILED" },
  });
}

/** Crée l'intention de paiement (référence unique) avant la redirection vers le prestataire. */
export async function createSubscriptionPayment(params: {
  schoolId: string;
  plan: Exclude<SchoolPlan, "DECOUVERTE">;
  provider: "saspay" | "test";
  createdById: string;
}) {
  return prisma.subscriptionPayment.create({
    data: {
      schoolId: params.schoolId,
      plan: params.plan,
      amount: PLANS[params.plan].priceXaf,
      reference: `SOKU-${generateToken().slice(0, 16)}`,
      provider: params.provider,
      createdById: params.createdById,
    },
  });
}

export type ReconcileResult =
  | { status: "PAID"; periodEnd: Date | null }
  | { status: "PENDING" }
  | { status: "FAILED" }
  | { status: "MISMATCH" };

/**
 * Vérifie côté serveur, auprès du prestataire, l'état de la session liée à ce paiement
 * (webhook ET page de retour passent par ici) puis active / échoue de façon idempotente.
 */
export async function reconcileSubscriptionPayment(
  paymentId: string,
  provider: BillingProvider
): Promise<ReconcileResult> {
  const payment = await prisma.subscriptionPayment.findUnique({ where: { id: paymentId } });
  if (!payment) return { status: "FAILED" };
  if (payment.status === "PAID") return { status: "PAID", periodEnd: payment.periodEnd };
  if (payment.status === "FAILED") return { status: "FAILED" };
  if (!payment.providerSessionId || payment.provider !== provider.id) return { status: "PENDING" };

  const outcome: SessionOutcome = await provider.getSessionOutcome(payment.providerSessionId);
  const decision = decideActivation(outcome, payment.amount);
  if (decision === "activate") {
    const res = await markSubscriptionPaid(payment.id, {
      charged: outcome.charged === null ? null : Math.round(outcome.charged),
      net: outcome.netAmount === null ? null : Math.round(outcome.netAmount),
      transactionId: outcome.transactionId,
    });
    return { status: "PAID", periodEnd: res.periodEnd };
  }
  if (decision === "fail") {
    await markSubscriptionFailed(payment.id);
    return { status: "FAILED" };
  }
  if (decision === "mismatch") {
    console.error("[billing] montant/devise inattendus pour", payment.reference, outcome);
    return { status: "MISMATCH" };
  }
  if (outcome.transactionId && !payment.providerTransactionId) {
    await prisma.subscriptionPayment.update({
      where: { id: payment.id },
      data: { providerTransactionId: outcome.transactionId },
    });
  }
  return { status: "PENDING" };
}

/**
 * Webhook transaction.* : le corps ne contient ni l'id de session ni nos métadonnées.
 * On retrouve le paiement via l'id de transaction s'il est connu, sinon on revérifie les
 * sessions SasPay encore en attente (récentes) — la décision vient toujours de la vérification serveur.
 */
export async function reconcileFromWebhook(transactionId: string | null, provider: BillingProvider) {
  if (transactionId) {
    const known = await prisma.subscriptionPayment.findFirst({
      where: { provider: provider.id, providerTransactionId: transactionId },
    });
    if (known) return [await reconcileSubscriptionPayment(known.id, provider)];
  }
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const pending = await prisma.subscriptionPayment.findMany({
    where: { provider: provider.id, status: "PENDING", providerSessionId: { not: null }, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const results: ReconcileResult[] = [];
  for (const p of pending) results.push(await reconcileSubscriptionPayment(p.id, provider));
  return results;
}
