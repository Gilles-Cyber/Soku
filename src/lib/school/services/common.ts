import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import { hasPermission, type PermissionGroup } from "@/lib/school/permissions";

/** Défense en profondeur : chaque service revérifie le groupe de permission du membre. */
export function assertPerm(member: SchoolMember, group: PermissionGroup) {
  if (!hasPermission(member.role, group)) throw new AccessError();
}

export async function getActiveYear(schoolId: string) {
  return prisma.academicYear.findFirst({ where: { schoolId, isActive: true } });
}

export async function requireActiveYear(schoolId: string) {
  const year = await getActiveYear(schoolId);
  if (!year) {
    throw new ValidationError("Aucune année scolaire active. Créez-en une dans « Années scolaires ».");
  }
  return year;
}

/** Classes où l'enseignant intervient (matière attribuée) ou dont il est professeur principal. */
export async function teacherDivisionIds(schoolId: string, teacherId: string, academicYearId: string) {
  const divisions = await prisma.division.findMany({
    where: {
      schoolId,
      academicYearId,
      OR: [{ headTeacherId: teacherId }, { subjects: { some: { teacherId } } }],
    },
    select: { id: true },
  });
  return divisions.map((d) => d.id);
}

export type DivisionAccessMode = "read" | "attendance" | "bulletin";

/**
 * Charge une classe de l'école du membre et vérifie l'accès :
 *  - direction / secrétariat : toutes les classes de l'école ;
 *  - enseignant : classes où il enseigne (lecture, appel) ; bulletins = professeur principal uniquement.
 * Une classe d'une autre école est traitée comme inexistante (404).
 */
export async function getDivisionForMember(member: SchoolMember, divisionId: string, mode: DivisionAccessMode) {
  const division = await prisma.division.findFirst({
    where: { id: divisionId, schoolId: member.schoolId },
    include: { level: true, academicYear: true, headTeacher: { select: { id: true, name: true } } },
  });
  if (!division) throw new AccessError("Classe introuvable.", 404);

  if (member.role === "SCHOOL_ADMIN" || member.role === "SECRETARY") return division;
  if (member.role === "TEACHER") {
    if (mode === "bulletin") {
      if (division.headTeacherId === member.id) return division;
      throw new AccessError("Seul le professeur principal peut consulter les bulletins de cette classe.");
    }
    const teaches =
      division.headTeacherId === member.id ||
      (await prisma.divisionSubject.count({ where: { divisionId, teacherId: member.id } })) > 0;
    if (teaches) return division;
  }
  if (member.role === "ACCOUNTANT" && mode === "read") return division;
  throw new AccessError();
}

/** Élèves inscrits (actifs) d'une classe, triés par nom. */
export async function divisionStudents(divisionId: string) {
  const enrollments = await prisma.divisionEnrollment.findMany({
    where: { divisionId, status: "ACTIVE" },
    include: { student: true },
  });
  return enrollments
    .map((e) => ({ ...e.student, repeating: e.repeating, enrollmentId: e.id }))
    .sort((a, b) =>
      `${a.lastName} ${a.firstNames}`.localeCompare(`${b.lastName} ${b.firstNames}`, "fr")
    );
}

export function fullName(s: { lastName: string; firstNames: string }) {
  return `${s.lastName.toUpperCase()} ${s.firstNames}`;
}

/** "2026-10-15" → Date à minuit UTC (stockage des dates sans heure). */
export function parseIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function toIsoDate(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

export function formatDateFr(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(d);
}
