import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import { formatMatricule } from "@/lib/school/matricule";
import { generateToken } from "@/lib/school/tokens";
import { checkEnrollmentLimit } from "@/lib/billing/plans";
import { assertPerm, parseIsoDate, requireActiveYear } from "@/lib/school/services/common";
import type { createStudentSchema, guardianSchema, studentSchema } from "@/lib/validators/school";

type Tx = Prisma.TransactionClient;

/** Alloue le prochain matricule de l'école (compteur incrémenté atomiquement). */
export async function nextMatricule(tx: Tx, schoolId: string, yearStart: number): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const school = await tx.school.update({
      where: { id: schoolId },
      data: { matriculeCounter: { increment: 1 } },
      select: { matriculeCounter: true, matriculePrefix: true },
    });
    const matricule = formatMatricule(school.matriculePrefix, yearStart, school.matriculeCounter);
    const taken = await tx.student.findUnique({ where: { schoolId_matricule: { schoolId, matricule } } });
    if (!taken) return matricule;
  }
  throw new ValidationError("Impossible de générer un matricule unique, réessayez.");
}

/** Nombre d'élèves inscrits (actifs) sur l'année. */
export async function countActiveEnrollments(schoolId: string, academicYearId: string, tx: Tx | typeof prisma = prisma) {
  return tx.divisionEnrollment.count({ where: { schoolId, academicYearId, status: "ACTIVE" } });
}

/** Limite de l'offre SaaS, vérifiée côté serveur avant toute inscription. */
export async function assertCanEnroll(tx: Tx | typeof prisma, schoolId: string, academicYearId: string, adding: number) {
  const school = await tx.school.findUniqueOrThrow({
    where: { id: schoolId },
    select: { plan: true, planExpiresAt: true },
  });
  const current = await countActiveEnrollments(schoolId, academicYearId, tx);
  const check = checkEnrollmentLimit(school.plan, school.planExpiresAt, current, adding);
  if (!check.ok) {
    throw new ValidationError(
      `Limite de l'offre ${check.planName} atteinte (${check.limit} élèves inscrits). Passez à une offre supérieure dans « Abonnement ».`
    );
  }
}

async function loadDivisionInYear(tx: Tx | typeof prisma, schoolId: string, divisionId: string, academicYearId?: string) {
  const division = await tx.division.findFirst({
    where: { id: divisionId, schoolId, ...(academicYearId ? { academicYearId } : {}) },
  });
  if (!division) throw new AccessError("Classe introuvable.", 404);
  return division;
}

async function assertCapacity(tx: Tx | typeof prisma, division: { id: string; capacity: number | null; name: string }) {
  if (!division.capacity) return;
  const n = await tx.divisionEnrollment.count({ where: { divisionId: division.id, status: "ACTIVE" } });
  if (n >= division.capacity) {
    throw new ValidationError(`La classe ${division.name} est complète (${division.capacity} places).`);
  }
}

type StudentFields = z.infer<typeof studentSchema>;

function studentData(input: StudentFields) {
  return {
    lastName: input.lastName.toUpperCase(),
    firstNames: input.firstNames,
    sex: input.sex,
    birthDate: input.birthDate ? parseIsoDate(input.birthDate) : null,
    birthPlace: input.birthPlace ?? null,
    nationality: input.nationality,
    status: input.status,
    notes: input.notes ?? null,
  } as const;
}

function guardianData(g: z.infer<typeof guardianSchema>) {
  return {
    name: g.name,
    relation: g.relation,
    phone: g.phone ?? null,
    whatsapp: g.whatsapp ?? g.phone ?? null,
    email: g.email ? g.email : null,
  };
}

export async function createStudent(member: SchoolMember, input: z.infer<typeof createStudentSchema>) {
  assertPerm(member, "SCOLARITE");
  const year = await requireActiveYear(member.schoolId);
  return prisma.$transaction(async (tx) => {
    const matricule = await nextMatricule(tx, member.schoolId, year.startDate.getUTCFullYear());
    const student = await tx.student.create({
      data: {
        ...studentData(input),
        schoolId: member.schoolId,
        matricule,
        parentToken: generateToken(),
        cardToken: generateToken(),
        guardians: input.guardian
          ? { create: { ...guardianData(input.guardian), schoolId: member.schoolId, isPrimary: true } }
          : undefined,
      },
    });
    if (input.divisionId) {
      const division = await loadDivisionInYear(tx, member.schoolId, input.divisionId, year.id);
      await assertCapacity(tx, division);
      await assertCanEnroll(tx, member.schoolId, year.id, 1);
      await tx.divisionEnrollment.create({
        data: {
          schoolId: member.schoolId,
          studentId: student.id,
          academicYearId: year.id,
          divisionId: division.id,
          repeating: input.repeating,
        },
      });
    }
    return student;
  });
}

export async function updateStudent(member: SchoolMember, studentId: string, input: StudentFields) {
  assertPerm(member, "SCOLARITE");
  const res = await prisma.student.updateMany({
    where: { id: studentId, schoolId: member.schoolId },
    data: studentData(input),
  });
  if (res.count === 0) throw new AccessError("Élève introuvable.", 404);
}

async function loadStudent(tx: Tx | typeof prisma, member: SchoolMember, studentId: string) {
  const student = await tx.student.findFirst({ where: { id: studentId, schoolId: member.schoolId } });
  if (!student) throw new AccessError("Élève introuvable.", 404);
  return student;
}

/** Inscrit un élève dans une classe de l'année active (ou le transfère s'il est déjà inscrit). */
export async function enrollOrTransfer(
  member: SchoolMember,
  input: { studentId: string; divisionId: string; repeating: boolean }
) {
  assertPerm(member, "SCOLARITE");
  const year = await requireActiveYear(member.schoolId);
  return prisma.$transaction(async (tx) => {
    const student = await loadStudent(tx, member, input.studentId);
    const division = await loadDivisionInYear(tx, member.schoolId, input.divisionId, year.id);
    const existing = await tx.divisionEnrollment.findUnique({
      where: { studentId_academicYearId: { studentId: student.id, academicYearId: year.id } },
    });
    if (existing && existing.divisionId === division.id && existing.status === "ACTIVE") {
      await tx.divisionEnrollment.update({ where: { id: existing.id }, data: { repeating: input.repeating } });
      return { transferred: false };
    }
    await assertCapacity(tx, division);
    if (!existing || existing.status !== "ACTIVE") await assertCanEnroll(tx, member.schoolId, year.id, 1);
    if (existing) {
      await tx.divisionEnrollment.update({
        where: { id: existing.id },
        data: { divisionId: division.id, repeating: input.repeating, status: "ACTIVE", leftAt: null },
      });
      return { transferred: true };
    }
    await tx.divisionEnrollment.create({
      data: {
        schoolId: member.schoolId,
        studentId: student.id,
        academicYearId: year.id,
        divisionId: division.id,
        repeating: input.repeating,
      },
    });
    return { transferred: false };
  });
}

export async function withdrawEnrollment(member: SchoolMember, studentId: string) {
  assertPerm(member, "SCOLARITE");
  const year = await requireActiveYear(member.schoolId);
  await prisma.divisionEnrollment.updateMany({
    where: { studentId, academicYearId: year.id, schoolId: member.schoolId },
    data: { status: "WITHDRAWN", leftAt: new Date() },
  });
}

export async function addGuardian(member: SchoolMember, studentId: string, g: z.infer<typeof guardianSchema>) {
  assertPerm(member, "SCOLARITE");
  await loadStudent(prisma, member, studentId);
  return prisma.studentGuardian.create({
    data: { ...guardianData(g), schoolId: member.schoolId, studentId },
  });
}

export async function removeGuardian(member: SchoolMember, guardianId: string) {
  assertPerm(member, "SCOLARITE");
  const res = await prisma.studentGuardian.deleteMany({ where: { id: guardianId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Contact introuvable.", 404);
}

/** Lie un contact parent à un compte PARENT existant (recherché par email). */
export async function linkGuardianToParent(member: SchoolMember, guardianId: string, email: string) {
  assertPerm(member, "SCOLARITE");
  const guardian = await prisma.studentGuardian.findFirst({ where: { id: guardianId, schoolId: member.schoolId } });
  if (!guardian) throw new AccessError("Contact introuvable.", 404);
  const parent = await prisma.user.findUnique({ where: { email } });
  if (!parent || parent.role !== "PARENT") {
    throw new ValidationError("Aucun compte parent avec cet email. Le parent doit d'abord créer un compte « Parent ».");
  }
  await prisma.studentGuardian.update({ where: { id: guardian.id }, data: { userId: parent.id } });
}

/** Lie la fiche à un compte élève (STUDENT) existant. */
export async function linkStudentAccount(member: SchoolMember, studentId: string, email: string | null) {
  assertPerm(member, "SCOLARITE");
  await loadStudent(prisma, member, studentId);
  if (!email) {
    await prisma.student.update({ where: { id: studentId }, data: { userId: null } });
    return;
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "STUDENT") throw new ValidationError("Aucun compte élève avec cet email.");
  if (user.schoolId && user.schoolId !== member.schoolId) {
    throw new ValidationError("Ce compte élève est rattaché à une autre école.");
  }
  const already = await prisma.student.findFirst({ where: { userId: user.id, NOT: { id: studentId } } });
  if (already) throw new ValidationError("Ce compte élève est déjà lié à une autre fiche.");
  await prisma.$transaction([
    prisma.student.update({ where: { id: studentId }, data: { userId: user.id } }),
    prisma.user.update({ where: { id: user.id }, data: { schoolId: member.schoolId } }),
  ]);
}

export async function regenerateParentToken(member: SchoolMember, studentId: string) {
  assertPerm(member, "SCOLARITE");
  const res = await prisma.student.updateMany({
    where: { id: studentId, schoolId: member.schoolId },
    data: { parentToken: generateToken() },
  });
  if (res.count === 0) throw new AccessError("Élève introuvable.", 404);
}

export async function setStudentPhoto(member: SchoolMember, studentId: string, photoUrl: string | null) {
  assertPerm(member, "SCOLARITE");
  const res = await prisma.student.updateMany({
    where: { id: studentId, schoolId: member.schoolId },
    data: { photoUrl },
  });
  if (res.count === 0) throw new AccessError("Élève introuvable.", 404);
}

/**
 * Réinscription en masse vers l'année cible. Les élèves déjà inscrits sur l'année cible sont ignorés.
 * La limite de l'offre est vérifiée pour l'ensemble du lot.
 */
export async function bulkReenroll(
  member: SchoolMember,
  targetYearId: string,
  items: { studentId: string; divisionId: string; repeating: boolean }[]
) {
  assertPerm(member, "SCOLARITE");
  return prisma.$transaction(
    async (tx) => {
      const year = await tx.academicYear.findFirst({ where: { id: targetYearId, schoolId: member.schoolId } });
      if (!year) throw new AccessError("Année introuvable.", 404);
      const divisionIds = [...new Set(items.map((i) => i.divisionId))];
      const divisions = await tx.division.findMany({
        where: { id: { in: divisionIds }, schoolId: member.schoolId, academicYearId: year.id },
      });
      if (divisions.length !== divisionIds.length) throw new ValidationError("Classe cible invalide.");
      const studentIds = [...new Set(items.map((i) => i.studentId))];
      const students = await tx.student.count({ where: { id: { in: studentIds }, schoolId: member.schoolId } });
      if (students !== studentIds.length) throw new AccessError("Élève introuvable.", 404);
      const already = await tx.divisionEnrollment.findMany({
        where: { academicYearId: year.id, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const skip = new Set(already.map((a) => a.studentId));
      const toCreate = items.filter((i) => !skip.has(i.studentId));
      if (toCreate.length > 0) await assertCanEnroll(tx, member.schoolId, year.id, toCreate.length);
      await tx.divisionEnrollment.createMany({
        data: toCreate.map((i) => ({
          schoolId: member.schoolId,
          studentId: i.studentId,
          academicYearId: year.id,
          divisionId: i.divisionId,
          repeating: i.repeating,
        })),
      });
      return { created: toCreate.length, skipped: items.length - toCreate.length };
    },
    { timeout: 30_000 }
  );
}
