import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatXAF } from "@/lib/school/fees";
import { getActiveYear } from "@/lib/school/services/common";
import { schoolFinanceOverview } from "@/lib/school/services/finance";
import { formatCameroonPhone, whatsappLink } from "@/lib/school/phone";
import { EmptyState, NoActiveYear, PageHeader, StatCard, TableWrap, td, th } from "@/components/gestion/ui";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Débiteurs" };

export default async function DebtorsPage({ searchParams }: PageProps<"/finances/debiteurs">) {
  const member = await requireSchoolPage(PERM.FINANCE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const sp = await searchParams;
  const classe = typeof sp.classe === "string" ? sp.classe : "";
  const echus = sp.echus === "1";
  const now = new Date();
  const [overview, school] = await Promise.all([
    schoolFinanceOverview(member.schoolId, year.id, now),
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId }, select: { name: true } }),
  ]);
  const rows = overview.rows
    .filter((r) => r.balance.balance > 0)
    .filter((r) => !classe || r.divisionId === classe)
    .filter((r) => !echus || r.overdue > 0)
    .sort((a, b) => a.divisionName.localeCompare(b.divisionName, "fr") || b.overdue - a.overdue || a.name.localeCompare(b.name, "fr"));
  const totalBalance = rows.reduce((s, r) => s + r.balance.balance, 0);
  const totalOverdue = rows.reduce((s, r) => s + r.overdue, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Débiteurs" description="Élèves ayant un reste à payer. Relance WhatsApp en un clic (message prérempli, envoyé depuis votre téléphone)." />
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="classe" className="mb-1 block text-sm font-medium">
            Classe
          </label>
          <Select id="classe" name="classe" defaultValue={classe} className="w-48">
            <option value="">Toutes</option>
            {overview.divisions.map((d) => (
              <option key={d.divisionId} value={d.divisionId}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="echus" value="1" defaultChecked={echus} className="h-4 w-4" /> Seulement les échéances dépassées
        </label>
        <Button type="submit" variant="outline">
          Filtrer
        </Button>
      </form>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Élèves débiteurs" value={rows.length} />
        <StatCard label="Total restant dû" value={formatXAF(totalBalance)} tone="destructive" />
        <StatCard label="Dont échu" value={formatXAF(totalOverdue)} tone="accent" />
      </div>
      {rows.length === 0 ? (
        <EmptyState>Aucun débiteur pour ce filtre.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Classe</th>
              <th className={th}>Élève</th>
              <th className={th}>Reste dû</th>
              <th className={th}>Échu</th>
              <th className={th}>Parent</th>
              <th className={th}>Relance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const wa = whatsappLink(
                r.guardian?.whatsapp ?? r.guardian?.phone,
                `Bonjour ${r.guardian?.name ?? ""}, ${school.name} vous rappelle que le solde des frais de scolarité de ${r.name} (${r.divisionName}) est de ${formatXAF(r.balance.balance)}${r.overdue > 0 ? `, dont ${formatXAF(r.overdue)} échus (${r.overdueLabels.join(", ")})` : ""}. Merci de régulariser à l'économat. Si vous avez déjà payé, veuillez ignorer ce message.`
              );
              return (
                <tr key={r.studentId}>
                  <td className={td}>{r.divisionName}</td>
                  <td className={td}>
                    <Link href={`/finances/eleves/${r.studentId}`} className="text-primary hover:underline">
                      {r.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.matricule}</span>
                  </td>
                  <td className={`${td} font-semibold`}>{formatXAF(r.balance.balance)}</td>
                  <td className={`${td} ${r.overdue > 0 ? "text-destructive" : ""}`}>{r.overdue > 0 ? formatXAF(r.overdue) : "—"}</td>
                  <td className={td}>
                    {r.guardian?.name ?? "—"}
                    {r.guardian?.phone && <span className="block text-xs text-muted-foreground">{formatCameroonPhone(r.guardian.phone)}</span>}
                  </td>
                  <td className={td}>
                    {wa ? (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                        WhatsApp
                      </a>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
