import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getActiveYear, teacherDivisionIds } from "@/lib/school/services/common";
import { teacherTimetable } from "@/lib/school/services/vie-scolaire";
import { TimetableGrid } from "@/components/gestion/timetable-grid";
import { EmptyState, NoActiveYear, PageHeader, SectionTitle } from "@/components/gestion/ui";
import { PrintButton } from "@/components/gestion/print-button";

export const metadata = { title: "Emplois du temps" };

export default async function TimetablesPage() {
  const member = await requireSchoolPage(PERM.CLASSES_READ);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const isTeacher = member.role === "TEACHER";
  const onlyIds = isTeacher ? await teacherDivisionIds(member.schoolId, member.id, year.id) : null;
  const [divisions, mine] = await Promise.all([
    prisma.division.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id, ...(onlyIds ? { id: { in: onlyIds } } : {}) },
      include: { _count: { select: { timetableSlots: true } } },
      orderBy: { name: "asc" },
    }),
    isTeacher ? teacherTimetable(member.schoolId, member.id, year.id) : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={isTeacher ? "Mon emploi du temps" : "Emplois du temps"} actions={isTeacher && mine.length > 0 ? <PrintButton /> : undefined} />
      {isTeacher && (
        <div className="mb-8">
          <TimetableGrid
            slots={mine.map((s) => ({
              id: s.id,
              dayOfWeek: s.dayOfWeek,
              startTime: s.startTime,
              endTime: s.endTime,
              title: s.division.name,
              subtitle: [s.divisionSubject?.subject.name ?? s.label, s.room].filter(Boolean).join(" · "),
            }))}
          />
        </div>
      )}
      <div className="print:hidden">
        <SectionTitle>{isTeacher ? "Mes classes" : "Par classe"}</SectionTitle>
        {divisions.length === 0 ? (
          <EmptyState>Aucune classe.</EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {divisions.map((d) => (
              <Link
                key={d.id}
                href={`/gestion/emploi-du-temps/${d.id}`}
                className="rounded-xl border border-border bg-card p-4 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <p className="font-semibold">{d.name}</p>
                <p className="text-xs text-muted-foreground">{d._count.timetableSlots} cours / semaine</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
