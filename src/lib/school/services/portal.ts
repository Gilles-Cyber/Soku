import { prisma } from "@/lib/prisma";
import { isWellFormedToken } from "@/lib/school/tokens";
import { parsePeriod, type Period } from "@/lib/school/grading";
import { summarizeAttendance } from "@/lib/school/attendance";
import { buildClassBulletins } from "@/lib/school/services/bulletins";
import { getActiveYear } from "@/lib/school/services/common";
import { getStudentBalance } from "@/lib/school/services/finance";
import { divisionTimetable } from "@/lib/school/services/vie-scolaire";
import { markToValue } from "@/lib/school/services/marks";

/** Élèves visibles par un compte PARENT : contacts liés au compte, ou lien parent-enfant historique. */
export async function parentStudentIds(parentUserId: string): Promise<string[]> {
  const students = await prisma.student.findMany({
    where: {
      OR: [
        { guardians: { some: { userId: parentUserId } } },
        { user: { studentProfile: { parents: { some: { parent: { userId: parentUserId } } } } } },
      ],
    },
    select: { id: true },
  });
  return students.map((s) => s.id);
}

export async function findStudentByParentToken(token: string) {
  if (!isWellFormedToken(token)) return null;
  return prisma.student.findUnique({ where: { parentToken: token } });
}

export async function findStudentByCardToken(token: string) {
  if (!isWellFormedToken(token)) return null;
  return prisma.student.findUnique({ where: { cardToken: token } });
}

/** Données en lecture seule d'UN élève (portail parent, portail élève). */
export async function getPortalData(studentId: string) {
  const student = await prisma.student.findUniqueOrThrow({
    where: { id: studentId },
    include: { school: true },
  });
  const year = await getActiveYear(student.schoolId);
  if (!year) return { student, year: null } as const;

  const enrollment = await prisma.divisionEnrollment.findUnique({
    where: { studentId_academicYearId: { studentId, academicYearId: year.id } },
    include: { division: { include: { headTeacher: { select: { name: true } } } } },
  });

  const [sequences, marks, attendance, discipline, announcements, finance] = await Promise.all([
    prisma.sequence.findMany({ where: { academicYearId: year.id }, include: { term: true }, orderBy: { number: "asc" } }),
    prisma.mark.findMany({
      where: { studentId, sequence: { academicYearId: year.id } },
      include: { sequence: { select: { number: true } } },
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId, date: { gte: year.startDate, lte: year.endDate } },
      orderBy: { date: "desc" },
    }),
    prisma.disciplineRecord.findMany({ where: { studentId, academicYearId: year.id }, orderBy: { date: "desc" } }),
    prisma.schoolAnnouncement.findMany({
      where: {
        schoolId: student.schoolId,
        OR: [{ divisionId: null }, ...(enrollment ? [{ divisionId: enrollment.divisionId }] : [])],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    getStudentBalance(student.schoolId, studentId, year.id),
  ]);

  let subjects: { subjectId: string; name: string; coefficient: number; teacher: string | null }[] = [];
  let timetable: Awaited<ReturnType<typeof divisionTimetable>> = [];
  const summaries: { period: Period; key: string; average: number | null; rank: string; effectif: number }[] = [];

  if (enrollment) {
    const ds = await prisma.divisionSubject.findMany({
      where: { divisionId: enrollment.divisionId },
      include: { subject: true, teacher: { select: { name: true } } },
      orderBy: { subject: { order: "asc" } },
    });
    subjects = ds.map((d) => ({
      subjectId: d.subjectId,
      name: d.subject.name,
      coefficient: d.coefficient,
      teacher: d.teacher?.name ?? null,
    }));
    timetable = await divisionTimetable(student.schoolId, enrollment.divisionId);

    // Synthèse par trimestre (et séquences) ayant au moins une note.
    const withMarks = new Set(marks.map((m) => m.sequence.number));
    const periods: string[] = [];
    for (const s of sequences) if (withMarks.has(s.number)) periods.push(`S${s.number}`);
    const terms = [...new Set(sequences.filter((s) => withMarks.has(s.number)).map((s) => s.term.number))];
    for (const t of terms) periods.push(`T${t}`);
    for (const key of periods) {
      const period = parsePeriod(key)!;
      const data = await buildClassBulletins(student.schoolId, enrollment.divisionId, period);
      const me = data.report.students.find((r) => r.studentId === studentId);
      summaries.push({
        period,
        key,
        average: me?.average ?? null,
        rank: me?.rank ? `${me.rank.rank}${me.rank.exAequo ? " ex æquo" : ""}` : "NC",
        effectif: data.students.length,
      });
    }
  }

  const markGrid = new Map(marks.map((m) => [`${m.subjectId}|${m.sequence.number}`, markToValue(m)]));

  return {
    student,
    year,
    enrollment,
    sequences,
    subjects,
    markGrid,
    summaries,
    attendance,
    attendanceSummary: summarizeAttendance(attendance),
    discipline,
    announcements,
    finance,
    timetable,
  } as const;
}

export type PortalData = Awaited<ReturnType<typeof getPortalData>>;

/**
 * Accès en lecture d'un utilisateur connecté à UN élève :
 * parent lié, élève lui-même, ou personnel de la même école ayant la permission demandée.
 */
export async function canUserViewStudent(
  userId: string,
  studentId: string,
  staffRoles: readonly string[]
): Promise<boolean> {
  const [user, student] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, schoolId: true } }),
    prisma.student.findUnique({ where: { id: studentId }, select: { id: true, schoolId: true, userId: true } }),
  ]);
  if (!user || !student) return false;
  if (user.role === "STUDENT") return student.userId === user.id;
  if (user.role === "PARENT") return (await parentStudentIds(user.id)).includes(student.id);
  return staffRoles.includes(user.role) && user.schoolId === student.schoolId;
}
