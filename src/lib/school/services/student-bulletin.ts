import { prisma } from "@/lib/prisma";
import { getActiveYear } from "@/lib/school/services/common";
import { buildClassBulletins } from "@/lib/school/services/bulletins";
import type { Period } from "@/lib/school/grading";

/** Bulletin d'UN Ã©lÃ¨ve (classe de l'annÃ©e active). L'appelant DOIT avoir vÃ©rifiÃ© l'accÃ¨s Ã  cet Ã©lÃ¨ve. */
export async function buildStudentBulletin(studentId: string, period: Period) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, schoolId: true } });
  if (!student) return null;
  const year = await getActiveYear(student.schoolId);
  if (!year) return null;
  const enrollment = await prisma.divisionEnrollment.findUnique({
    where: { studentId_academicYearId: { studentId, academicYearId: year.id } },
  });
  if (!enrollment) return null;
  const data = await buildClassBulletins(student.schoolId, enrollment.divisionId, period);
  if (!data.students.some((s) => s.id === studentId)) return null;
  return data;
}
