import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM, hasPermission } from "@/lib/school/permissions";
import { formatAverage } from "@/lib/school/grading";
import { formatDateFr, fullName, getActiveYear, teacherDivisionIds } from "@/lib/school/services/common";
import { mostAbsentStudents } from "@/lib/school/services/vie-scolaire";
import { whatsappLink } from "@/lib/school/phone";
import { EmptyState, LinkButton, NoActiveYear, PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";

export const metadata = { title: "Présences" };

export default async function AttendancePage() {
  const member = await requireSchoolPage(PERM.ATTENDANCE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const isAdmin = hasPermission(member.role, "ATTENDANCE_ADMIN");
  const onlyIds = member.role === "TEACHER" ? await teacherDivisionIds(member.schoolId, member.id, year.id) : null;
  const divisions = await prisma.division.findMany({
    where: { schoolId: member.schoolId, academicYearId: year.id, ...(onlyIds ? { id: { in: onlyIds } } : {}) },
    include: { attendanceCalls: { orderBy: { date: "desc" }, take: 1 } },
    orderBy: { name: "asc" },
  });
  const [top, pending] = isAdmin
    ? await Promise.all([
        mostAbsentStudents(member.schoolId, year.id, 10),
        prisma.attendanceRecord.count({ where: { schoolId: member.schoolId, status: "ABSENT", justified: false } }),
      ])
    : [[], 0];
  const school = await prisma.school.findUniqueOrThrow({ where: { id: member.schoolId }, select: { name: true } });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Présences"
        description="Appel par classe et par demi-journée. Les heures d'absence alimentent les bulletins."
        actions={isAdmin ? <LinkButton href="/gestion/presences/justifications">Justifications ({pending})</LinkButton> : undefined}
      />
      {divisions.length === 0 ? (
        <EmptyState>Aucune classe.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d) => (
            <Link
              key={d.id}
              href={`/gestion/presences/appel/${d.id}`}
              className="rounded-xl border border-border bg-card p-4 transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <p className="font-semibold">{d.name}</p>
              <p className="text-xs text-muted-foreground">
                {d.attendanceCalls[0] ? `Dernier appel : ${formatDateFr(d.attendanceCalls[0].date)} (${d.attendanceCalls[0].session})` : "Aucun appel"}
              </p>
              <p className="mt-2 text-sm text-primary">Faire l&apos;appel →</p>
            </Link>
          ))}
        </div>
      )}

      {isAdmin && (
        <>
          <SectionTitle>Élèves les plus absents ({year.name})</SectionTitle>
          {top.length === 0 ? (
            <EmptyState>Aucune absence enregistrée.</EmptyState>
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Élève</th>
                  <th className={th}>Classe</th>
                  <th className={th}>Non justifiées</th>
                  <th className={th}>Justifiées</th>
                  <th className={th}>Parent</th>
                </tr>
              </thead>
              <tbody>
                {top.map((t) => {
                  const wa = whatsappLink(
                    t.guardian?.whatsapp ?? t.guardian?.phone,
                    `Bonjour ${t.guardian?.name ?? ""}, ${school.name} vous informe que ${t.student.firstNames} ${t.student.lastName} totalise ${formatAverage(t.unjustified)} heure(s) d'absence non justifiée(s) cette année. Merci de prendre contact avec l'établissement.`
                  );
                  return (
                    <tr key={t.student.id}>
                      <td className={td}>{fullName(t.student)}</td>
                      <td className={td}>{t.division}</td>
                      <td className={`${td} font-semibold text-destructive`}>{formatAverage(t.unjustified)} h</td>
                      <td className={td}>{formatAverage(t.justified)} h</td>
                      <td className={td}>
                        {wa ? (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                            Prévenir sur WhatsApp
                          </a>
                        ) : (
                          <span className="text-muted-foreground">Pas de numéro</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
        </>
      )}
    </div>
  );
}
