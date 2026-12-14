import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { ROLE_LABEL } from "@/lib/nav";
import { getActiveYear } from "@/lib/school/services/common";
import { ResetPasswordButton, StaffCreateForm } from "@/components/gestion/staff-forms";
import { PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Personnel" };

export default async function StaffPage() {
  const member = await requireSchoolPage(PERM.STAFF);
  const year = await getActiveYear(member.schoolId);
  const staff = await prisma.user.findMany({
    where: { schoolId: member.schoolId, role: { in: ["SCHOOL_ADMIN", "SECRETARY", "ACCOUNTANT", "TEACHER"] } },
    include: {
      divisionSubjects: year
        ? { where: { division: { academicYearId: year.id } }, include: { subject: { select: { name: true } }, division: { select: { name: true } } } }
        : { take: 0, include: { subject: { select: { name: true } }, division: { select: { name: true } } } },
      headOfDivisions: year ? { where: { academicYearId: year.id }, select: { name: true } } : { take: 0, select: { name: true } },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Personnel" description="Direction, secrétariat, économat et enseignants de l'établissement." />
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Nom</th>
            <th className={th}>Rôle</th>
            <th className={th}>Matières et classes {year ? `(${year.name})` : ""}</th>
            <th className={th}>Prof. principal</th>
            <th className={th}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {staff.map((u) => {
            const bySubject = new Map<string, string[]>();
            for (const ds of u.divisionSubjects) bySubject.set(ds.subject.name, [...(bySubject.get(ds.subject.name) ?? []), ds.division.name]);
            return (
              <tr key={u.id}>
                <td className={td}>
                  {u.name}
                  <span className="block text-xs text-muted-foreground">{u.email}</span>
                  {u.mustChangePassword && <Badge variant="warning">Mot de passe temporaire</Badge>}
                </td>
                <td className={td}>{ROLE_LABEL[u.role]}</td>
                <td className={`${td} max-w-sm whitespace-normal text-xs`}>
                  {[...bySubject.entries()].map(([s, d]) => `${s} : ${d.join(", ")}`).join(" · ") || "—"}
                </td>
                <td className={td}>{u.headOfDivisions.map((d) => d.name).join(", ") || "—"}</td>
                <td className={td}>{u.id !== member.id && <ResetPasswordButton userId={u.id} name={u.name} />}</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
      <SectionTitle>Ajouter un membre du personnel</SectionTitle>
      <div className="rounded-xl border border-border bg-card p-4">
        <StaffCreateForm />
      </div>
    </div>
  );
}
