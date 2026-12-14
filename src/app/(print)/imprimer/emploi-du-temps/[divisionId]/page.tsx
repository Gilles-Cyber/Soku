import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getDivisionForMember } from "@/lib/school/services/common";
import { divisionTimetable } from "@/lib/school/services/vie-scolaire";
import { TimetableGrid } from "@/components/gestion/timetable-grid";
import { DocumentHeader } from "@/components/gestion/document-header";

export const metadata = { title: "Emploi du temps" };

export default async function PrintTimetablePage({ params }: PageProps<"/imprimer/emploi-du-temps/[divisionId]">) {
  const { divisionId } = await params;
  const member = await requireSchoolPage(PERM.CLASSES_READ);
  const division = await guardPage(getDivisionForMember(member, divisionId, "read"));
  const [school, slots] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } }),
    divisionTimetable(member.schoolId, division.id),
  ]);
  return (
    <article className="mx-auto max-w-[297mm] bg-white p-6 text-black shadow-md print:p-0 print:shadow-none">
      <DocumentHeader school={school} />
      <h1 className="my-3 text-center text-base font-bold uppercase">
        Emploi du temps — {division.name} — {division.academicYear.name}
      </h1>
      <TimetableGrid
        compact
        slots={slots.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          title: s.divisionSubject?.subject.name ?? s.label ?? "",
          subtitle: [s.teacher?.name, s.room].filter(Boolean).join(" · "),
        }))}
      />
      {division.headTeacher && <p className="mt-3 text-sm">Professeur principal : {division.headTeacher.name}</p>}
    </article>
  );
}
