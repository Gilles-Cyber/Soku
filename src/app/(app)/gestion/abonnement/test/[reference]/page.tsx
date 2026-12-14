import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { PLANS } from "@/lib/billing/plans";
import { isTestModeAllowed } from "@/lib/billing/providers";
import { formatXAF } from "@/lib/school/fees";
import { formatDateFr } from "@/lib/school/services/common";
import { confirmTestPaymentAction } from "@/lib/school/actions/billing";
import { ActionButton } from "@/components/gestion/action-button";
import { LinkButton, Notice, PageHeader } from "@/components/gestion/ui";

export const metadata = { title: "Mode test — aucun paiement réel" };

/** Page de « paiement » du TestProvider : uniquement quand le mode test est autorisé. */
export default async function TestCheckoutPage({ params }: PageProps<"/gestion/abonnement/test/[reference]">) {
  const { reference } = await params;
  const member = await requireSchoolPage(PERM.BILLING);
  if (!isTestModeAllowed()) notFound();
  const payment = await prisma.subscriptionPayment.findFirst({
    where: { reference: reference.slice(0, 64), schoolId: member.schoolId, provider: "test" },
  });
  if (!payment) notFound();
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Mode test — aucun paiement réel" />
      <Notice tone="warning">
        Ce serveur n&apos;a pas de clés SasPay : cette page simule le paiement pour les démonstrations et le développement. Aucune somme
        n&apos;est débitée.
      </Notice>
      <div className="rounded-xl border border-border bg-card p-5 text-sm">
        <p>
          Offre : <strong>{PLANS[payment.plan].name}</strong> (30 jours)
        </p>
        <p>
          Montant : <strong>{formatXAF(payment.amount)}</strong>
        </p>
        <p>Référence : {payment.reference}</p>
        <p>Créé le : {formatDateFr(payment.createdAt)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {payment.status === "PENDING" ? (
            <ActionButton action={confirmTestPaymentAction.bind(null, payment.reference)} variant="default" size="default">
              Confirmer l&apos;activation (simulation)
            </ActionButton>
          ) : (
            <p className="font-semibold">Statut : {payment.status === "PAID" ? "activé" : "échoué"}</p>
          )}
          <LinkButton href="/gestion/abonnement">Retour à l&apos;abonnement</LinkButton>
        </div>
      </div>
    </div>
  );
}
