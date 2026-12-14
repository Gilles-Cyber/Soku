"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { idArg } from "@/lib/school/form";
import { ValidationError } from "@/lib/school/member";
import { subscribeSchema } from "@/lib/validators/school";
import { PLANS } from "@/lib/billing/plans";
import { getBillingProvider, isTestModeAllowed } from "@/lib/billing/providers";
import {
  createSubscriptionPayment,
  markSubscriptionPaid,
  reconcileSubscriptionPayment,
} from "@/lib/billing/subscription";
import { prisma } from "@/lib/prisma";

async function appOrigin(): Promise<string> {
  const fromEnv = process.env.APP_URL ?? process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  if (fromEnv) return new URL(fromEnv).origin;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Démarre le paiement d'une offre : crée l'intention, puis redirige vers la page de paiement. */
export async function startSubscriptionAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  let redirectUrl: string | null = null;
  const result = await handleAction<undefined>(async () => {
    const member = await requireSchoolMember(PERM.BILLING);
    const { plan } = subscribeSchema.parse({ plan: formData.get("plan") });
    const provider = getBillingProvider();
    if (!provider) {
      throw new ValidationError("Le paiement en ligne n'est pas configuré. Contactez l'équipe SOKU.");
    }
    const payment = await createSubscriptionPayment({
      schoolId: member.schoolId,
      plan,
      provider: provider.id,
      createdById: member.id,
    });
    const origin = await appOrigin();
    const checkout = await provider.createCheckout({
      reference: payment.reference,
      amount: payment.amount,
      description: `Abonnement SOKU — offre ${PLANS[plan].name} (30 jours)`,
      returnUrl: `${origin}/gestion/abonnement/retour?ref=${encodeURIComponent(payment.reference)}`,
      customer: { name: member.name, email: member.email },
      metadata: { subscription_reference: payment.reference, school_id: member.schoolId, plan },
    });
    if (checkout.sessionId) {
      await prisma.subscriptionPayment.update({
        where: { id: payment.id },
        data: { providerSessionId: checkout.sessionId },
      });
    }
    redirectUrl = checkout.redirectUrl;
    return { ok: true };
  });
  if (result.ok && redirectUrl) redirect(redirectUrl);
  return result;
}

/** Mode test uniquement : confirme l'activation sans paiement réel. */
export async function confirmTestPaymentAction(reference: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.BILLING);
    if (!isTestModeAllowed()) throw new ValidationError("Le mode test est désactivé.");
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { reference: String(reference).slice(0, 64), schoolId: member.schoolId, provider: "test" },
    });
    if (!payment) throw new ValidationError("Paiement de test introuvable.");
    const res = await markSubscriptionPaid(payment.id);
    revalidatePath("/gestion/abonnement");
    return { ok: true, message: res.applied ? "Offre activée (mode test)." : "Déjà activée." };
  });
}

/** Revérifie un paiement en attente auprès du prestataire (bouton « Vérifier »). */
export async function recheckSubscriptionAction(paymentId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.BILLING);
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { id: idArg(paymentId), schoolId: member.schoolId },
    });
    if (!payment) throw new ValidationError("Paiement introuvable.");
    const provider = getBillingProvider();
    if (!provider || provider.id !== payment.provider) throw new ValidationError("Prestataire indisponible.");
    const res = await reconcileSubscriptionPayment(payment.id, provider);
    revalidatePath("/gestion/abonnement");
    const label = {
      PAID: "Paiement confirmé : offre activée.",
      PENDING: "Paiement toujours en attente.",
      FAILED: "Paiement échoué ou annulé.",
      MISMATCH: "Montant ou devise inattendus : contactez l'équipe SOKU.",
    }[res.status];
    return { ok: true, message: label };
  });
}
