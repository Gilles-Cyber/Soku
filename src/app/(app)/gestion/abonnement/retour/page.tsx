import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { PLANS } from "@/lib/billing/plans";
import { getBillingProvider } from "@/lib/billing/providers";
import { reconcileSubscriptionPayment } from "@/lib/billing/subscription";
import { formatXAF } from "@/lib/school/fees";
import { formatDateFr } from "@/lib/school/services/common";
import { EmptyState, LinkButton, Notice, PageHeader } from "@/components/gestion/ui";

export const metadata = { title: "Résultat du paiement" };

/**
 * Retour depuis la page de paiement SasPay. On n'affiche JAMAIS « payé » sur la seule foi de l'URL :
 * le statut est revérifié côté serveur auprès de SasPay (GET de la session) avant toute activation.
 */
export default async function SubscriptionReturnPage({ searchParams }: PageProps<"/gestion/abonnement/retour">) {
  const member = await requireSchoolPage(PERM.BILLING);
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref.slice(0, 64) : "";
  const payment = ref
    ? await prisma.subscriptionPayment.findFirst({ where: { reference: ref, schoolId: member.schoolId } })
    : null;
  if (!payment) {
    return (
      <div className="mx-auto max-w-lg">
        <PageHeader title="Résultat du paiement" />
        <EmptyState>Paiement introuvable.</EmptyState>
      </div>
    );
  }
  let status: "PAID" | "PENDING" | "FAILED" | "MISMATCH" | "ERROR" = payment.status;
  const provider = getBillingProvider();
  if (payment.status === "PENDING" && provider && provider.id === payment.provider && payment.provider === "saspay") {
    try {
      status = (await reconcileSubscriptionPayment(payment.id, provider)).status;
    } catch (e) {
      console.error("[billing] vérification au retour impossible", e);
      status = "ERROR";
    }
  }
  const fresh = await prisma.subscriptionPayment.findUniqueOrThrow({ where: { id: payment.id } });
  const content = {
    PAID: { tone: "success" as const, text: `Paiement confirmé. Offre ${PLANS[fresh.plan].name} active jusqu'au ${formatDateFr(fresh.periodEnd)}.` },
    PENDING: { tone: "info" as const, text: "Paiement en attente de confirmation par l'opérateur. Revenez dans quelques minutes ou utilisez « Vérifier » sur la page Abonnement." },
    FAILED: { tone: "warning" as const, text: "Le paiement a échoué ou a été annulé. Aucune somme n'a été prise en compte ; vous pouvez réessayer." },
    MISMATCH: { tone: "warning" as const, text: "Le montant ou la devise reçus ne correspondent pas à l'offre : l'offre n'a pas été activée. Contactez l'équipe SOKU." },
    ERROR: { tone: "warning" as const, text: "Impossible de vérifier le paiement pour le moment. Réessayez plus tard depuis la page Abonnement." },
  }[status];

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Résultat du paiement" />
      <Notice tone={content.tone}>{content.text}</Notice>
      <div className="rounded-xl border border-border bg-card p-5 text-sm">
        <p>Offre : {PLANS[fresh.plan].name}</p>
        <p>Montant : {formatXAF(fresh.amount)}</p>
        <p>Référence : {fresh.reference}</p>
      </div>
      <div className="mt-4">
        <LinkButton href="/gestion/abonnement">Retour à l&apos;abonnement</LinkButton>
      </div>
    </div>
  );
}
