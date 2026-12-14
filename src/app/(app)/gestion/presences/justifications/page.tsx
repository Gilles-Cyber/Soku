import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { ATTENDANCE_LABEL } from "@/lib/school/attendance";
import { formatAverage } from "@/lib/school/grading";
import { formatDateFr, fullName } from "@/lib/school/services/common";
import { justifyAbsenceAction } from "@/lib/school/actions/vie-scolaire";
import { ActionForm } from "@/components/gestion/action-form";
import { EmptyState, PageHeader, SectionTitle } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Justifications d'absence" };

export default async function JustificationsPage() {
  const member = await requireSchoolPage(PERM.ATTENDANCE_ADMIN);
  const [pending, recent] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { schoolId: member.schoolId, status: { in: ["ABSENT", "RETARD"] }, justified: false },
      include: { student: true, division: { select: { name: true } } },
      orderBy: { date: "desc" },
      take: 100,
    }),
    prisma.attendanceRecord.findMany({
      where: { schoolId: member.schoolId, justified: true, justifiedAt: { not: null }, status: { not: "EXCUSE" } },
      include: { student: true, division: { select: { name: true } } },
      orderBy: { justifiedAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Justifications d'absence" description="Absences et retards non justifiés, du plus récent au plus ancien (100 au plus)." />
      {pending.length === 0 ? (
        <EmptyState>Aucune absence en attente de justification.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {pending.map((r) => (
            <li key={r.id} className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm">
                <strong>{fullName(r.student)}</strong> · {r.division.name} · {ATTENDANCE_LABEL[r.status]} le {formatDateFr(r.date)} ({r.session}) ·{" "}
                {formatAverage(r.hours)} h
              </p>
              <ActionForm action={justifyAbsenceAction} submitLabel="Justifier" submitSize="sm" submitVariant="outline" className="mt-2">
                <input type="hidden" name="recordId" value={r.id} />
                <label htmlFor={`j-${r.id}`} className="sr-only">
                  Motif de la justification
                </label>
                <Input id={`j-${r.id}`} name="justification" placeholder="Motif (ex. certificat médical)" required minLength={3} maxLength={300} />
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      {recent.length > 0 && (
        <>
          <SectionTitle>Dernières justifications</SectionTitle>
          <ul className="space-y-1 text-sm">
            {recent.map((r) => (
              <li key={r.id}>
                {fullName(r.student)} ({r.division.name}) — {formatDateFr(r.date)} {r.session} : {r.justification}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
