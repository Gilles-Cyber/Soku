import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { PAID_PLANS, PLANS, effectivePlan } from "@/lib/billing/plans";
import { getBillingProvider } from "@/lib/billing/providers";
import { formatXAF } from "@/lib/school/fees";
import { formatDateFr, getActiveYear } from "@/lib/school/services/common";
import { countActiveEnrollments } from "@/lib/school/services/students";
import { recheckSubscriptionAction, startSubscriptionAction } from "@/lib/school/actions/billing";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { Notice, PageHeader, SectionTitle, StatCard, TableWrap, td, th } from "@/components/gestion/ui";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Abonnement SOKU" };

const STATUS = { PENDING: "En attente", PAID: "Payé", FAILED: "Échoué / annulé" } as const;

export default async function SubscriptionPage() {
  const member = await requireSchoolPage(PERM.BILLING);
  const [school, year, history] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } }),
    getActiveYear(member.schoolId),
    prisma.subscriptionPayment.findMany({ where: { schoolId: member.schoolId }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const students = year ? await countActiveEnrollments(member.schoolId, year.id) : 0;
  const now = new Date();
  const current = effectivePlan(school.plan, school.planExpiresAt, now);
  const plan = PLANS[current];
  const provider = getBillingProvider();
  const expired = school.plan !== "DECOUVERTE" && current === "DECOUVERTE";

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Abonnement SOKU" description="Offre de l'établissement, limite d'élèves inscrits et paiement de l'abonnement mensuel." />
      {provider?.isTest && (
        <Notice tone="warning">
          <strong>Mode test — aucun paiement réel.</strong> Les clés SasPay ne sont pas configurées : l&apos;activation se fait par simple confirmation.
        </Notice>
      )}
      {provider && !provider.isTest && <Notice>Paiement sécurisé via {provider.label} (Mobile Money, carte).</Notice>}
      {!provider && <Notice tone="warning">Le paiement en ligne n&apos;est pas configuré sur ce serveur.</Notice>}
      {expired && <Notice tone="warning">Votre offre {PLANS[school.plan].name} a expiré le {formatDateFr(school.planExpiresAt)} : l&apos;établissement est revenu à l&apos;offre Découverte.</Notice>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Offre actuelle" value={plan.name} hint={plan.priceXaf ? `${formatXAF(plan.priceXaf)} / mois` : "Gratuite"} />
        <StatCard
          label="Élèves inscrits (année active)"
          value={`${students}${plan.maxStudents ? ` / ${plan.maxStudents}` : ""}`}
          hint={plan.maxStudents ? "Au-delà, l'inscription de nouveaux élèves est bloquée." : "Illimité"}
          tone={plan.maxStudents && students >= plan.maxStudents ? "destructive" : "secondary"}
        />
        <StatCard
          label="Échéance"
          value={current === "DECOUVERTE" ? "—" : formatDateFr(school.planExpiresAt)}
          hint={current === "DECOUVERTE" ? "Sans engagement" : "Renouvelez avant cette date pour prolonger de 30 jours."}
          tone="accent"
        />
      </div>

      <SectionTitle>Offres</SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        {(["DECOUVERTE", ...PAID_PLANS] as const).map((code) => {
          const p = PLANS[code];
          const isCurrent = code === current;
          return (
            <div key={code} className={`flex flex-col rounded-xl border bg-card p-5 ${isCurrent ? "border-primary" : "border-border"}`}>
              <p className="font-display text-lg font-bold">
                {p.name} {isCurrent && <Badge variant="secondary">Actuelle</Badge>}
              </p>
              <p className="mt-1 text-2xl font-bold text-primary">{p.priceXaf ? formatXAF(p.priceXaf) : "Gratuit"}</p>
              <p className="text-xs text-muted-foreground">{p.priceXaf ? "par mois (30 jours)" : "sans limite de durée"}</p>
              <p className="mt-3 flex-1 text-sm">{p.maxStudents ? `Jusqu'à ${p.maxStudents} élèves inscrits` : "Élèves illimités"}</p>
              {code !== "DECOUVERTE" && provider && (
                <ActionForm action={startSubscriptionAction} submitLabel={isCurrent ? "Prolonger de 30 jours" : "Choisir cette offre"} pendingLabel="Redirection…" className="mt-4">
                  <input type="hidden" name="plan" value={code} />
                </ActionForm>
              )}
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <>
          <SectionTitle>Historique des paiements d&apos;abonnement</SectionTitle>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Date</th>
                <th className={th}>Offre</th>
                <th className={th}>Montant</th>
                <th className={th}>Prestataire</th>
                <th className={th}>Statut</th>
                <th className={th}>Valable jusqu&apos;au</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td className={td}>{formatDateFr(h.createdAt)}</td>
                  <td className={td}>{PLANS[h.plan].name}</td>
                  <td className={td}>{formatXAF(h.amount)}</td>
                  <td className={td}>{h.provider === "test" ? "Mode test" : "SasPay"}</td>
                  <td className={td}>
                    <Badge variant={h.status === "PAID" ? "secondary" : h.status === "FAILED" ? "destructive" : "warning"}>{STATUS[h.status]}</Badge>
                    {h.status === "PENDING" && h.provider === "saspay" && (
                      <span className="ml-2">
                        <ActionButton action={recheckSubscriptionAction.bind(null, h.id)}>Vérifier</ActionButton>
                      </span>
                    )}
                  </td>
                  <td className={td}>{h.periodEnd ? formatDateFr(h.periodEnd) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </>
      )}
    </div>
  );
}
