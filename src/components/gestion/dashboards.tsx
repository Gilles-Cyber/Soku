import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatXAF, startOfDay } from "@/lib/school/fees";
import { formatAverage, parsePeriod } from "@/lib/school/grading";
import { fullName, getActiveYear } from "@/lib/school/services/common";
import { schoolFinanceOverview } from "@/lib/school/services/finance";
import { mostAbsentStudents } from "@/lib/school/services/vie-scolaire";
import { buildClassBulletins } from "@/lib/school/services/bulletins";
import { EmptyState, NoActiveYear, SectionTitle, StatCard, TableWrap, td, th } from "@/components/gestion/ui";

function QuickActions({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Actions rapides" className="mb-6 flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

async function enrollmentStats(schoolId: string, yearId: string) {
  const enrollments = await prisma.divisionEnrollment.findMany({
    where: { schoolId, academicYearId: yearId, status: "ACTIVE" },
    select: { enrolledAt: true, division: { select: { id: true, name: true } }, student: { select: { sex: true } } },
  });
  const byDivision = new Map<string, { id: string; name: string; boys: number; girls: number }>();
  for (const e of enrollments) {
    const d = byDivision.get(e.division.id) ?? { id: e.division.id, name: e.division.name, boys: 0, girls: 0 };
    if (e.student.sex === "M") d.boys++;
    else d.girls++;
    byDivision.set(e.division.id, d);
  }
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  return {
    total: enrollments.length,
    boys: enrollments.filter((e) => e.student.sex === "M").length,
    recent: enrollments.filter((e) => e.enrolledAt >= since).length,
    divisions: [...byDivision.values()].sort((a, b) => a.name.localeCompare(b.name, "fr")),
  };
}

/** Tableau de bord de la direction. */
export async function DirectionDashboard({ schoolId }: { schoolId: string }) {
  const year = await getActiveYear(schoolId);
  if (!year) return <NoActiveYear canCreate />;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [stats, finance, month, absent, lastMarked, divisions] = await Promise.all([
    enrollmentStats(schoolId, year.id),
    schoolFinanceOverview(schoolId, year.id, now),
    prisma.feePayment.aggregate({ where: { schoolId, voidedAt: null, paidAt: { gte: monthStart } }, _sum: { amount: true } }),
    mostAbsentStudents(schoolId, year.id, 5),
    prisma.mark.findFirst({
      where: { schoolId, sequence: { academicYearId: year.id } },
      orderBy: { sequence: { number: "desc" } },
      select: { sequence: { select: { number: true, name: true } } },
    }),
    prisma.division.findMany({ where: { schoolId, academicYearId: year.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const seq = lastMarked?.sequence;
  const averages = seq
    ? await Promise.all(
        divisions.map(async (d) => {
          const data = await buildClassBulletins(schoolId, d.id, parsePeriod(`S${seq.number}`)!);
          return { ...d, stats: data.report.stats };
        })
      )
    : [];

  return (
    <div>
      <QuickActions
        items={[
          { href: "/gestion/eleves/nouveau", label: "Inscrire un élève" },
          { href: "/finances/paiements", label: "Encaisser un paiement" },
          { href: "/gestion/presences", label: "Faire l'appel" },
          { href: "/gestion/notes", label: "Saisir des notes" },
          { href: "/gestion/bulletins", label: "Bulletins" },
          { href: "/gestion/communication", label: "Publier une annonce" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Élèves inscrits ${year.name}`} value={stats.total} hint={`${stats.boys} garçons · ${stats.total - stats.boys} filles`} />
        <StatCard label="Nouvelles inscriptions (30 j)" value={stats.recent} tone="accent" />
        <StatCard
          label="Recouvrement des frais"
          value={finance.rate === null ? "—" : `${formatAverage(finance.rate)} %`}
          hint={`Encaissé ce mois : ${formatXAF(month._sum.amount ?? 0)}`}
          tone="secondary"
        />
        <StatCard label="Impayés" value={formatXAF(finance.totalUnpaid)} tone="destructive" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>Effectifs par classe</SectionTitle>
          {stats.divisions.length === 0 ? (
            <EmptyState>Aucun élève inscrit.</EmptyState>
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Classe</th>
                  <th className={th}>Garçons</th>
                  <th className={th}>Filles</th>
                  <th className={th}>Total</th>
                </tr>
              </thead>
              <tbody>
                {stats.divisions.map((d) => (
                  <tr key={d.id}>
                    <td className={td}>
                      <Link href={`/gestion/classes/${d.id}`} className="text-primary hover:underline">
                        {d.name}
                      </Link>
                    </td>
                    <td className={td}>{d.boys}</td>
                    <td className={td}>{d.girls}</td>
                    <td className={`${td} font-semibold`}>{d.boys + d.girls}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
        <div>
          <SectionTitle>Moyennes par classe {seq ? `— ${seq.name}` : ""}</SectionTitle>
          {averages.length === 0 ? (
            <EmptyState>Aucune note saisie.</EmptyState>
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Classe</th>
                  <th className={th}>Moyenne</th>
                  <th className={th}>Réussite</th>
                </tr>
              </thead>
              <tbody>
                {averages.map((a) => (
                  <tr key={a.id}>
                    <td className={td}>{a.name}</td>
                    <td className={td}>{formatAverage(a.stats.average)}</td>
                    <td className={td}>{a.stats.successRate === null ? "—" : `${formatAverage(a.stats.successRate)} %`}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
        <div>
          <SectionTitle>Recouvrement par classe</SectionTitle>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Classe</th>
                <th className={th}>Taux</th>
                <th className={th}>Débiteurs</th>
              </tr>
            </thead>
            <tbody>
              {finance.divisions.map((d) => (
                <tr key={d.divisionId}>
                  <td className={td}>{d.name}</td>
                  <td className={td}>{d.rate === null ? "—" : `${formatAverage(d.rate)} %`}</td>
                  <td className={td}>{d.debtors}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </div>
        <div>
          <SectionTitle>Élèves les plus absents</SectionTitle>
          {absent.length === 0 ? (
            <EmptyState>Aucune absence enregistrée.</EmptyState>
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Élève</th>
                  <th className={th}>Classe</th>
                  <th className={th}>Non justifiées</th>
                </tr>
              </thead>
              <tbody>
                {absent.map((a) => (
                  <tr key={a.student.id}>
                    <td className={td}>{fullName(a.student)}</td>
                    <td className={td}>{a.division}</td>
                    <td className={td}>{formatAverage(a.unjustified)} h</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
      </div>
    </div>
  );
}

/** Tableau de bord de l'économe. */
export async function AccountantDashboard({ schoolId }: { schoolId: string }) {
  const year = await getActiveYear(schoolId);
  if (!year) return <NoActiveYear canCreate={false} />;
  const now = new Date();
  const [finance, today] = await Promise.all([
    schoolFinanceOverview(schoolId, year.id, now),
    prisma.feePayment.aggregate({
      where: { schoolId, voidedAt: null, paidAt: { gte: startOfDay(now) } },
      _sum: { amount: true },
      _count: true,
    }),
  ]);
  const overdue = finance.rows.filter((r) => r.overdue > 0);
  return (
    <div>
      <QuickActions
        items={[
          { href: "/finances/paiements", label: "Encaisser un paiement" },
          { href: "/finances/debiteurs?echus=1", label: "Relancer les retards" },
          { href: "/finances/caisse", label: "Caisse du jour" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Encaissé aujourd'hui" value={formatXAF(today._sum.amount ?? 0)} hint={`${today._count} reçu(s)`} tone="secondary" />
        <StatCard label="Taux de recouvrement" value={finance.rate === null ? "—" : `${formatAverage(finance.rate)} %`} />
        <StatCard label="Reste à recouvrer" value={formatXAF(finance.totalUnpaid)} tone="destructive" />
        <StatCard label="Élèves en retard de paiement" value={overdue.length} tone="accent" />
      </div>
    </div>
  );
}

/** Tableau de bord du secrétariat. */
export async function SecretaryDashboard({ schoolId }: { schoolId: string }) {
  const year = await getActiveYear(schoolId);
  if (!year) return <NoActiveYear canCreate={false} />;
  const [stats, pending, withoutClass] = await Promise.all([
    enrollmentStats(schoolId, year.id),
    prisma.attendanceRecord.count({ where: { schoolId, status: "ABSENT", justified: false } }),
    prisma.student.count({ where: { schoolId, status: "ACTIF", enrollments: { none: { academicYearId: year.id, status: "ACTIVE" } } } }),
  ]);
  return (
    <div>
      <QuickActions
        items={[
          { href: "/gestion/eleves/nouveau", label: "Inscrire un élève" },
          { href: "/gestion/eleves/import", label: "Importer (CSV)" },
          { href: "/gestion/presences/justifications", label: "Justifier des absences" },
          { href: "/gestion/communication/whatsapp", label: "Messages WhatsApp" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Élèves inscrits ${year.name}`} value={stats.total} />
        <StatCard label="Nouvelles inscriptions (30 j)" value={stats.recent} tone="accent" />
        <StatCard label="Absences à justifier" value={pending} tone="destructive" />
        <StatCard label="Élèves actifs sans classe" value={withoutClass} tone="secondary" />
      </div>
    </div>
  );
}
