import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { PAYMENT_METHOD_LABEL, formatXAF } from "@/lib/school/fees";
import { formatDateFr, fullName, getActiveYear } from "@/lib/school/services/common";
import { EmptyState, NoActiveYear, PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Encaisser un paiement" };

export default async function PaymentsPage({ searchParams }: PageProps<"/finances/paiements">) {
  const member = await requireSchoolPage(PERM.FINANCE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const [found, recent] = await Promise.all([
    q
      ? prisma.student.findMany({
          where: {
            schoolId: member.schoolId,
            OR: [
              { lastName: { contains: q, mode: "insensitive" } },
              { firstNames: { contains: q, mode: "insensitive" } },
              { matricule: { contains: q, mode: "insensitive" } },
            ],
          },
          include: { enrollments: { where: { academicYearId: year.id }, include: { division: { select: { name: true } } } } },
          orderBy: { lastName: "asc" },
          take: 30,
        })
      : Promise.resolve([]),
    prisma.feePayment.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id },
      include: { student: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Encaisser un paiement" description="Recherchez l'élève, puis saisissez le paiement sur sa fiche financière. Un reçu numéroté est généré." />
      <form className="mb-4 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Élève
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" autoFocus />
        <Button type="submit" variant="secondary">
          Rechercher
        </Button>
      </form>
      {q && (
        <ul className="mb-6 divide-y divide-border rounded-xl border border-border bg-card">
          {found.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">Aucun élève trouvé.</li>}
          {found.map((s) => (
            <li key={s.id}>
              <Link href={`/finances/eleves/${s.id}`} className="flex justify-between gap-3 px-4 py-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span>
                  <strong>{fullName(s)}</strong> <span className="text-muted-foreground">{s.matricule}</span>
                </span>
                <span className="text-muted-foreground">{s.enrollments[0]?.division.name ?? "sans classe"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Derniers paiements</SectionTitle>
      {recent.length === 0 ? (
        <EmptyState>Aucun paiement enregistré.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Reçu</th>
              <th className={th}>Date</th>
              <th className={th}>Élève</th>
              <th className={th}>Montant</th>
              <th className={th}>Mode</th>
              <th className={th}>Encaissé par</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((p) => (
              <tr key={p.id} className={p.voidedAt ? "text-muted-foreground line-through" : undefined}>
                <td className={td}>
                  <Link href={`/imprimer/recu/${p.id}`} className="font-mono text-primary underline">
                    {p.receiptNumber}
                  </Link>
                </td>
                <td className={td}>{formatDateFr(p.paidAt)}</td>
                <td className={td}>
                  <Link href={`/finances/eleves/${p.studentId}`} className="hover:underline">
                    {fullName(p.student)}
                  </Link>
                </td>
                <td className={td}>{formatXAF(p.amount)}</td>
                <td className={td}>{PAYMENT_METHOD_LABEL[p.method]}</td>
                <td className={td}>{p.receivedByName}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
