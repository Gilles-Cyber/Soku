import { prisma } from "@/lib/prisma";
import {
  computeClassReport,
  parseThresholds,
  type MarkValue,
  type Period,
} from "@/lib/school/grading";
import { summarizeAttendance, type AttendanceSummary } from "@/lib/school/attendance";
import { divisionStudents } from "@/lib/school/services/common";
import { markToValue } from "@/lib/school/services/marks";

/** Séquences couvertes par une période. */
export function periodSequenceNumbers(period: Period, sequences: { number: number; termNumber: number }[]) {
  if (period.kind === "SEQ") return [period.number];
  if (period.kind === "TERM") return sequences.filter((s) => s.termNumber === period.number).map((s) => s.number);
  return sequences.map((s) => s.number);
}

/**
 * Données complètes des bulletins d'une classe pour une période.
 * L'appelant DOIT avoir vérifié l'accès à la classe (getDivisionForMember(..., "bulletin")).
 */
export async function buildClassBulletins(schoolId: string, divisionId: string, period: Period) {
  const division = await prisma.division.findFirstOrThrow({
    where: { id: divisionId, schoolId },
    include: { level: true, academicYear: true, headTeacher: { select: { name: true } } },
  });
  const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId } });
  const sequences = await prisma.sequence.findMany({
    where: { academicYearId: division.academicYearId },
    include: { term: true },
    orderBy: { number: "asc" },
  });
  const seqDefs = sequences.map((s) => ({ number: s.number, termNumber: s.term.number }));
  const divisionSubjects = await prisma.divisionSubject.findMany({
    where: { divisionId },
    include: { subject: true, teacher: { select: { name: true } } },
  });
  divisionSubjects.sort(
    (a, b) =>
      (a.subject.group ?? "").localeCompare(b.subject.group ?? "", "fr") ||
      a.subject.order - b.subject.order ||
      a.subject.name.localeCompare(b.subject.name, "fr")
  );
  const students = await divisionStudents(divisionId);
  const studentIds = students.map((s) => s.id);

  const marks = await prisma.mark.findMany({
    where: { studentId: { in: studentIds }, sequence: { academicYearId: division.academicYearId } },
    include: { sequence: { select: { number: true } } },
  });
  const markMap = new Map<string, MarkValue>();
  for (const m of marks) markMap.set(`${m.studentId}|${m.subjectId}|${m.sequence.number}`, markToValue(m));

  const report = computeClassReport({
    period,
    sequences: seqDefs,
    studentIds,
    subjects: divisionSubjects.map((ds) => ({ subjectId: ds.subjectId, coefficient: ds.coefficient })),
    getMark: (studentId, subjectId, n) => markMap.get(`${studentId}|${subjectId}|${n}`) ?? null,
    thresholds: parseThresholds(school.appreciationScale),
  });

  // Fenêtre de dates de la période (absences, discipline) ; à défaut, toute l'année.
  const included = new Set(periodSequenceNumbers(period, seqDefs));
  const periodSeqs = sequences.filter((s) => included.has(s.number));
  const starts = periodSeqs.map((s) => s.startDate).filter((d): d is Date => !!d);
  const ends = periodSeqs.map((s) => s.endDate).filter((d): d is Date => !!d);
  const from = starts.length === periodSeqs.length && starts.length > 0
    ? new Date(Math.min(...starts.map((d) => d.getTime())))
    : division.academicYear.startDate;
  const to = ends.length === periodSeqs.length && ends.length > 0
    ? new Date(Math.max(...ends.map((d) => d.getTime())))
    : division.academicYear.endDate;

  const [attendance, discipline, council] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { studentId: { in: studentIds }, date: { gte: from, lte: to } },
      select: { studentId: true, status: true, hours: true, justified: true },
    }),
    prisma.disciplineRecord.findMany({
      where: { studentId: { in: studentIds }, academicYearId: division.academicYearId, date: { gte: from, lte: to } },
      orderBy: { date: "asc" },
    }),
    prisma.councilDecision.findMany({
      where: {
        studentId: { in: studentIds },
        academicYearId: division.academicYearId,
        period: period.kind === "YEAR" ? "A" : `${period.kind === "SEQ" ? "S" : "T"}${period.number}`,
      },
    }),
  ]);

  const attendanceByStudent = new Map<string, AttendanceSummary>();
  for (const id of studentIds) {
    attendanceByStudent.set(id, summarizeAttendance(attendance.filter((a) => a.studentId === id)));
  }

  return {
    school,
    division,
    period,
    sequences,
    subjects: divisionSubjects,
    students,
    report,
    attendance: attendanceByStudent,
    discipline: new Map(studentIds.map((id) => [id, discipline.filter((d) => d.studentId === id)])),
    council: new Map(council.map((c) => [c.studentId, c])),
    range: { from, to },
  };
}

export type ClassBulletins = Awaited<ReturnType<typeof buildClassBulletins>>;
