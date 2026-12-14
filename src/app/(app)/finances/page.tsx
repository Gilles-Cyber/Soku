import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatXAF, startOfDay } from "@/lib/school/fees";
import { formatAverage } from "@/lib/school/grading";
import { getActiveYear } from "@/lib/school/services/common";
import { schoolFinanceOverview } from "@/lib/school/services/finance";
import { LinkButton, NoActiveYear, PageHeader, SectionTitle, StatCard, TableWrap, td, th } from "@/components/gestion/ui";

export const metadata = { title: "Finances" };

export default async function FinancesPage() {
  const member = await requireSchoolPage(PERM.FINANCE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const today = startOfDay(now);
  const [overview, month, day] = await Promise.all([
    schoolFinanceOverview(member.schoolId, year.id, now),
    prisma.feePayment.aggregate({
      where: { schoolId: member.schoolId, voidedAt: null, paidAt: { gte: monthStart } },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.feePayment.aggregate({
      where: { schoolId: member.schoolId, voidedAt: null, paidAt: { gte: today } },
      _sum: { amount: true },
      _count: true,
    }),
  ]);
  const overdueTotal = overview.rows.reduce((s, r) => s + r.overdue, 0);
  const monthName = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Finances"
        description={`Frais de scolarité ${year.name}. Montants en FCFA.`}
        actions={
          <>
            <LinkButton href="/finances/paiements" variant="default">
              Encaisser un paiement
            </LinkButton>
            <LinkButton href="/finances/debiteurs">Débiteurs</LinkButton>
            <LinkButton href="/finances/caisse">Caisse du jour</LinkButton>
            <LinkButton href="/finances/frais">Frais par niveau</LinkButton>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Taux de recouvrement" value={overview.rate === null ? "—" : `${formatAverage(overview.rate)} %`} tone="secondary" />
        <StatCard label="Encaissé (année)" value={formatXAF(overview.totalPaid)} hint={`sur ${formatXAF(overview.totalDue)} attendus`} />
        <StatCard label="Reste à recouvrer" value={formatXAF(overview.totalUnpaid)} hint={`dont ${formatXAF(overdueTotal)} échus`} tone="destructive" />
        <StatCard
          label={`Encaissé en ${monthName}`}
          value={formatXAF(month._sum.amount ?? 0)}
          hint={`${month._count} paiement(s) · aujourd'hui ${formatXAF(day._sum.amount ?? 0)}`}
          tone="accent"
        />
      </div>

      <SectionTitle>Recouvrement par classe</SectionTitle>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Classe</th>
            <th className={th}>Élèves</th>
            <th className={th}>Attendu</th>
            <th className={th}>Encaissé</th>
            <th className={th}>Taux</th>
            <th className={th}>Débiteurs</th>
          </tr>
        </thead>
        <tbody>
          {overview.divisions.map((d) => (
            <tr key={d.divisionId}>
              <td className={td}>{d.name}</td>
              <td className={td}>{d.students}</td>
              <td className={td}>{formatXAF(d.due)}</td>
              <td className={td}>{formatXAF(d.paid)}</td>
              <td className={td}>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full bg-secondary" style={{ width: `${d.rate ?? 0}%` }} />
                  </div>
                  {d.rate === null ? "—" : `${formatAverage(d.rate)} %`}
                </div>
              </td>
              <td className={td}>
                <Link href={`/finances/debiteurs?classe=${d.divisionId}`} className="text-primary underline">
                  {d.debtors}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </div>
  );
}
