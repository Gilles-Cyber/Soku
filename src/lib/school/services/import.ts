import { prisma } from "@/lib/prisma";
import type { SchoolMember } from "@/lib/school/member";
import { validateStudentCsv, type CsvIssue } from "@/lib/school/csv";
import { generateToken } from "@/lib/school/tokens";
import { assertPerm, parseIsoDate, requireActiveYear } from "@/lib/school/services/common";
import { assertCanEnroll, nextMatricule } from "@/lib/school/services/students";

export type ImportReport = {
  dryRun: boolean;
  valid: number;
  created: number;
  enrolled: number;
  issues: CsvIssue[];
};

/**
 * Import CSV d'élèves. En mode « vérification » (dryRun), rien n'est écrit : on renvoie le rapport.
 * Une ligne invalide n'empêche pas l'import des autres ; les classes sont recherchées par nom
 * dans l'année active.
 */
export async function importStudentsCsv(member: SchoolMember, text: string, dryRun: boolean): Promise<ImportReport> {
  assertPerm(member, "SCOLARITE");
  const year = await requireActiveYear(member.schoolId);
  const { rows, issues } = validateStudentCsv(text);

  const divisions = await prisma.division.findMany({
    where: { schoolId: member.schoolId, academicYearId: year.id },
    select: { id: true, name: true },
  });
  const byName = new Map(divisions.map((d) => [d.name.trim().toLowerCase(), d.id]));
  const existing = await prisma.student.findMany({
    where: { schoolId: member.schoolId, matricule: { in: rows.flatMap((r) => (r.matricule ? [r.matricule] : [])) } },
    select: { matricule: true },
  });
  const taken = new Set(existing.map((e) => e.matricule));

  const accepted = rows.filter((r) => {
    if (r.divisionName && !byName.has(r.divisionName.trim().toLowerCase())) {
      issues.push({ line: r.line, message: `classe inconnue « ${r.divisionName} » pour l'année ${year.name}` });
      return false;
    }
    if (r.matricule && taken.has(r.matricule)) {
      issues.push({ line: r.line, message: `matricule déjà utilisé : ${r.matricule}` });
      return false;
    }
    return true;
  });
  issues.sort((a, b) => a.line - b.line);

  const toEnroll = accepted.filter((r) => r.divisionName).length;
  if (dryRun || accepted.length === 0) {
    if (toEnroll > 0) {
      try {
        await assertCanEnroll(prisma, member.schoolId, year.id, toEnroll);
      } catch (e) {
        issues.unshift({ line: 0, message: (e as Error).message });
      }
    }
    return { dryRun: true, valid: accepted.length, created: 0, enrolled: 0, issues };
  }

  return prisma.$transaction(
    async (tx) => {
      if (toEnroll > 0) await assertCanEnroll(tx, member.schoolId, year.id, toEnroll);
      let created = 0;
      let enrolled = 0;
      for (const r of accepted) {
        const matricule = r.matricule ?? (await nextMatricule(tx, member.schoolId, year.startDate.getUTCFullYear()));
        const student = await tx.student.create({
          data: {
            schoolId: member.schoolId,
            matricule,
            lastName: r.lastName,
            firstNames: r.firstNames,
            sex: r.sex,
            birthDate: r.birthDate ? parseIsoDate(r.birthDate) : null,
            birthPlace: r.birthPlace,
            nationality: r.nationality,
            parentToken: generateToken(),
            cardToken: generateToken(),
            guardians: r.guardian
              ? { create: { ...r.guardian, schoolId: member.schoolId, isPrimary: true } }
              : undefined,
          },
        });
        created++;
        if (r.divisionName) {
          await tx.divisionEnrollment.create({
            data: {
              schoolId: member.schoolId,
              studentId: student.id,
              academicYearId: year.id,
              divisionId: byName.get(r.divisionName.trim().toLowerCase())!,
              repeating: r.repeating,
            },
          });
          enrolled++;
        }
      }
      return { dryRun: false, valid: accepted.length, created, enrolled, issues };
    },
    { timeout: 60_000 }
  );
}
