import type { z } from "zod";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import { generateTemporaryPassword } from "@/lib/school/tokens";
import { assertPerm, getDivisionForMember, parseIsoDate } from "@/lib/school/services/common";
import type {
  academicYearSchema,
  announcementSchema,
  councilSchema,
  divisionSchema,
  divisionSubjectSchema,
  levelSchema,
  schoolSettingsSchema,
  sequenceUpdateSchema,
  staffSchema,
  subjectSchema,
} from "@/lib/validators/school";

export const DEFAULT_LEVELS = [
  { name: "6e", order: 1, cycle: "Premier cycle" },
  { name: "5e", order: 2, cycle: "Premier cycle" },
  { name: "4e", order: 3, cycle: "Premier cycle" },
  { name: "3e", order: 4, cycle: "Premier cycle" },
  { name: "2nde", order: 5, cycle: "Second cycle" },
  { name: "1ère", order: 6, cycle: "Second cycle" },
  { name: "Tle", order: 7, cycle: "Second cycle" },
];

type Tx = Prisma.TransactionClient;

/** Crée les 3 trimestres et 6 séquences (système camerounais) d'une année. */
export async function createDefaultTermsAndSequences(
  tx: Tx,
  schoolId: string,
  year: { id: string; startDate: Date; endDate: Date },
  labels: { term: string; sequence: string } = { term: "Trimestre", sequence: "Séquence" }
) {
  const span = year.endDate.getTime() - year.startDate.getTime();
  const sliceMs = span / 6;
  for (let t = 1; t <= 3; t++) {
    const term = await tx.term.create({
      data: { schoolId, academicYearId: year.id, number: t, name: `${labels.term} ${t}` },
    });
    for (const n of [2 * t - 1, 2 * t]) {
      const start = new Date(year.startDate.getTime() + (n - 1) * sliceMs);
      const end = new Date(year.startDate.getTime() + n * sliceMs - 24 * 3600 * 1000);
      await tx.sequence.create({
        data: {
          schoolId,
          academicYearId: year.id,
          termId: term.id,
          number: n,
          name: `${labels.sequence} ${n}`,
          startDate: new Date(start.toISOString().slice(0, 10) + "T00:00:00.000Z"),
          endDate: new Date(end.toISOString().slice(0, 10) + "T00:00:00.000Z"),
        },
      });
    }
  }
}

export async function createAcademicYear(member: SchoolMember, input: z.infer<typeof academicYearSchema>) {
  assertPerm(member, "STRUCTURE");
  const exists = await prisma.academicYear.findUnique({
    where: { schoolId_name: { schoolId: member.schoolId, name: input.name } },
  });
  if (exists) throw new ValidationError("Cette année scolaire existe déjà.");
  const school = await prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } });
  return prisma.$transaction(async (tx) => {
    const activeCount = await tx.academicYear.count({ where: { schoolId: member.schoolId, isActive: true } });
    const makeActive = input.makeActive || activeCount === 0;
    if (makeActive) {
      await tx.academicYear.updateMany({ where: { schoolId: member.schoolId }, data: { isActive: false } });
    }
    const year = await tx.academicYear.create({
      data: {
        schoolId: member.schoolId,
        name: input.name,
        startDate: parseIsoDate(input.startDate),
        endDate: parseIsoDate(input.endDate),
        isActive: makeActive,
      },
    });
    await createDefaultTermsAndSequences(tx, member.schoolId, year, {
      term: school.termLabel,
      sequence: school.sequenceLabel,
    });
    const levels = await tx.level.count({ where: { schoolId: member.schoolId } });
    if (levels === 0) {
      await tx.level.createMany({ data: DEFAULT_LEVELS.map((l) => ({ ...l, schoolId: member.schoolId })) });
    }
    return year;
  });
}

/** Une seule année active par école (bascule atomique). */
export async function activateAcademicYear(member: SchoolMember, yearId: string) {
  assertPerm(member, "STRUCTURE");
  const year = await prisma.academicYear.findFirst({ where: { id: yearId, schoolId: member.schoolId } });
  if (!year) throw new AccessError("Année introuvable.", 404);
  await prisma.$transaction([
    prisma.academicYear.updateMany({ where: { schoolId: member.schoolId }, data: { isActive: false } }),
    prisma.academicYear.update({ where: { id: year.id }, data: { isActive: true } }),
  ]);
}

export async function setSequenceLock(member: SchoolMember, sequenceId: string, locked: boolean) {
  assertPerm(member, "STRUCTURE");
  const res = await prisma.sequence.updateMany({ where: { id: sequenceId, schoolId: member.schoolId }, data: { locked } });
  if (res.count === 0) throw new AccessError("Séquence introuvable.", 404);
}

export async function updateSequence(member: SchoolMember, input: z.infer<typeof sequenceUpdateSchema>) {
  assertPerm(member, "STRUCTURE");
  const res = await prisma.sequence.updateMany({
    where: { id: input.sequenceId, schoolId: member.schoolId },
    data: {
      name: input.name,
      startDate: input.startDate ? parseIsoDate(input.startDate) : null,
      endDate: input.endDate ? parseIsoDate(input.endDate) : null,
    },
  });
  if (res.count === 0) throw new AccessError("Séquence introuvable.", 404);
}

export async function ensureDefaultLevels(member: SchoolMember) {
  assertPerm(member, "STRUCTURE");
  const existing = await prisma.level.findMany({ where: { schoolId: member.schoolId }, select: { name: true } });
  const names = new Set(existing.map((l) => l.name));
  const missing = DEFAULT_LEVELS.filter((l) => !names.has(l.name));
  if (missing.length) {
    await prisma.level.createMany({ data: missing.map((l) => ({ ...l, schoolId: member.schoolId })) });
  }
  return missing.length;
}

export async function upsertLevel(member: SchoolMember, levelId: string | null, input: z.infer<typeof levelSchema>) {
  assertPerm(member, "STRUCTURE");
  const dup = await prisma.level.findFirst({
    where: { schoolId: member.schoolId, name: input.name, ...(levelId ? { NOT: { id: levelId } } : {}) },
  });
  if (dup) throw new ValidationError("Un niveau porte déjà ce nom.");
  const data = { name: input.name, order: input.order, cycle: input.cycle ?? null };
  if (!levelId) return prisma.level.create({ data: { ...data, schoolId: member.schoolId } });
  const res = await prisma.level.updateMany({ where: { id: levelId, schoolId: member.schoolId }, data });
  if (res.count === 0) throw new AccessError("Niveau introuvable.", 404);
}

export async function deleteLevel(member: SchoolMember, levelId: string) {
  assertPerm(member, "STRUCTURE");
  const used = await prisma.division.count({ where: { levelId, schoolId: member.schoolId } });
  if (used > 0) throw new ValidationError("Ce niveau est utilisé par des classes.");
  const res = await prisma.level.deleteMany({ where: { id: levelId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Niveau introuvable.", 404);
}

export async function upsertSubject(member: SchoolMember, subjectId: string | null, input: z.infer<typeof subjectSchema>) {
  assertPerm(member, "STRUCTURE");
  const dup = await prisma.subject.findFirst({
    where: { schoolId: member.schoolId, code: input.code, ...(subjectId ? { NOT: { id: subjectId } } : {}) },
  });
  if (dup) throw new ValidationError("Une matière utilise déjà ce code.");
  const data = { name: input.name, code: input.code, group: input.group ?? null, order: input.order };
  if (!subjectId) return prisma.subject.create({ data: { ...data, schoolId: member.schoolId } });
  const res = await prisma.subject.updateMany({ where: { id: subjectId, schoolId: member.schoolId }, data });
  if (res.count === 0) throw new AccessError("Matière introuvable.", 404);
}

async function assertTeacherOfSchool(schoolId: string, userId: string | undefined, roles: string[] = ["TEACHER", "SCHOOL_ADMIN"]) {
  if (!userId) return;
  const u = await prisma.user.findFirst({ where: { id: userId, schoolId } });
  if (!u || !roles.includes(u.role)) throw new ValidationError("Enseignant invalide.");
}

export async function upsertDivision(
  member: SchoolMember,
  divisionId: string | null,
  academicYearId: string,
  input: z.infer<typeof divisionSchema>
) {
  assertPerm(member, "STRUCTURE");
  const year = await prisma.academicYear.findFirst({ where: { id: academicYearId, schoolId: member.schoolId } });
  if (!year) throw new AccessError("Année introuvable.", 404);
  const level = await prisma.level.findFirst({ where: { id: input.levelId, schoolId: member.schoolId } });
  if (!level) throw new ValidationError("Niveau invalide.");
  await assertTeacherOfSchool(member.schoolId, input.headTeacherId);
  const dup = await prisma.division.findFirst({
    where: { academicYearId: year.id, name: input.name, ...(divisionId ? { NOT: { id: divisionId } } : {}) },
  });
  if (dup) throw new ValidationError("Une classe porte déjà ce nom cette année.");
  const data = {
    name: input.name,
    levelId: level.id,
    series: input.series ?? null,
    capacity: input.capacity ?? null,
    room: input.room ?? null,
    headTeacherId: input.headTeacherId ?? null,
  };
  if (!divisionId) {
    return prisma.division.create({ data: { ...data, schoolId: member.schoolId, academicYearId: year.id } });
  }
  const res = await prisma.division.updateMany({ where: { id: divisionId, schoolId: member.schoolId }, data });
  if (res.count === 0) throw new AccessError("Classe introuvable.", 404);
}

export async function upsertDivisionSubject(member: SchoolMember, input: z.infer<typeof divisionSubjectSchema>) {
  assertPerm(member, "STRUCTURE");
  const division = await prisma.division.findFirst({ where: { id: input.divisionId, schoolId: member.schoolId } });
  if (!division) throw new AccessError("Classe introuvable.", 404);
  const subject = await prisma.subject.findFirst({ where: { id: input.subjectId, schoolId: member.schoolId } });
  if (!subject) throw new ValidationError("Matière invalide.");
  await assertTeacherOfSchool(member.schoolId, input.teacherId);
  return prisma.divisionSubject.upsert({
    where: { divisionId_subjectId: { divisionId: division.id, subjectId: subject.id } },
    create: {
      schoolId: member.schoolId,
      divisionId: division.id,
      subjectId: subject.id,
      coefficient: input.coefficient,
      teacherId: input.teacherId ?? null,
    },
    update: { coefficient: input.coefficient, teacherId: input.teacherId ?? null },
  });
}

export async function removeDivisionSubject(member: SchoolMember, divisionSubjectId: string) {
  assertPerm(member, "STRUCTURE");
  const marks = await prisma.mark.count({ where: { divisionSubjectId, schoolId: member.schoolId } });
  if (marks > 0) throw new ValidationError("Des notes existent pour cette matière : suppression impossible.");
  const res = await prisma.divisionSubject.deleteMany({ where: { id: divisionSubjectId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Matière introuvable.", 404);
}

/** Copie les matières/coefficients/enseignants d'une classe vers une autre (même école). */
export async function copyDivisionSubjects(member: SchoolMember, fromDivisionId: string, toDivisionId: string) {
  assertPerm(member, "STRUCTURE");
  const [from, to] = await Promise.all([
    prisma.division.findFirst({ where: { id: fromDivisionId, schoolId: member.schoolId }, include: { subjects: true } }),
    prisma.division.findFirst({ where: { id: toDivisionId, schoolId: member.schoolId } }),
  ]);
  if (!from || !to) throw new AccessError("Classe introuvable.", 404);
  await prisma.divisionSubject.createMany({
    data: from.subjects.map((s) => ({
      schoolId: member.schoolId,
      divisionId: to.id,
      subjectId: s.subjectId,
      coefficient: s.coefficient,
      teacherId: s.teacherId,
    })),
    skipDuplicates: true,
  });
}

export async function updateSchoolSettings(member: SchoolMember, input: z.infer<typeof schoolSettingsSchema>) {
  assertPerm(member, "STRUCTURE");
  await prisma.school.update({
    where: { id: member.schoolId },
    data: {
      headerLeft: input.headerLeft,
      headerRight: input.headerRight || null,
      phone: input.phone ?? null,
      email: input.email || null,
      city: input.city ?? null,
      matriculePrefix: input.matriculePrefix,
      termLabel: input.termLabel,
      sequenceLabel: input.sequenceLabel,
      appreciationScale: [...input.appreciationScale].sort((a, b) => a.min - b.min),
    },
  });
}

/** Conseil de classe : appréciations et décisions (direction uniquement). */
export async function saveCouncilDecisions(member: SchoolMember, input: z.infer<typeof councilSchema>) {
  assertPerm(member, "STRUCTURE");
  const division = await getDivisionForMember(member, input.divisionId, "bulletin");
  const enrolled = await prisma.divisionEnrollment.findMany({
    where: { divisionId: division.id, status: "ACTIVE" },
    select: { studentId: true },
  });
  const allowed = new Set(enrolled.map((e) => e.studentId));
  if (input.period !== "A" && input.items.some((i) => i.decision !== "")) {
    throw new ValidationError("Les décisions de passage ne concernent que le bilan annuel.");
  }
  await prisma.$transaction(
    input.items.map((item) => {
      if (!allowed.has(item.studentId)) throw new AccessError("Élève non inscrit dans cette classe.");
      const data = {
        appreciation: item.appreciation || null,
        decision: item.decision === "" ? null : item.decision,
        decidedById: member.id,
      };
      return prisma.councilDecision.upsert({
        where: {
          studentId_academicYearId_period: {
            studentId: item.studentId,
            academicYearId: division.academicYearId,
            period: input.period,
          },
        },
        create: { ...data, schoolId: member.schoolId, studentId: item.studentId, academicYearId: division.academicYearId, period: input.period },
        update: data,
      });
    })
  );
}

// ---------------- Personnel ----------------

/** Crée un compte du personnel avec un mot de passe temporaire (affiché une seule fois). */
export async function createStaffAccount(member: SchoolMember, input: z.infer<typeof staffSchema>) {
  assertPerm(member, "STAFF");
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ValidationError("Un compte existe déjà avec cet email.");
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const subjects = (input.subjects ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      schoolId: member.schoolId,
      passwordHash,
      mustChangePassword: true,
      ...(input.role === "TEACHER" ? { teacherProfile: { create: { subjects } } } : {}),
    },
  });
  return { user, temporaryPassword };
}

/** Réinitialise le mot de passe d'un membre du personnel de la même école. */
export async function resetStaffPassword(member: SchoolMember, userId: string) {
  assertPerm(member, "STAFF");
  const target = await prisma.user.findFirst({
    where: { id: userId, schoolId: member.schoolId, role: { in: ["TEACHER", "SECRETARY", "ACCOUNTANT", "SCHOOL_ADMIN"] } },
  });
  if (!target) throw new AccessError("Membre introuvable.", 404);
  if (target.id === member.id) throw new ValidationError("Utilisez « Mon compte » pour votre propre mot de passe.");
  const temporaryPassword = generateTemporaryPassword();
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: await bcrypt.hash(temporaryPassword, 12), mustChangePassword: true },
  });
  return { temporaryPassword, name: target.name };
}

// ---------------- Communication ----------------

export async function createAnnouncement(member: SchoolMember, input: z.infer<typeof announcementSchema>) {
  assertPerm(member, "COMMUNICATION");
  if (input.divisionId) {
    const d = await prisma.division.findFirst({ where: { id: input.divisionId, schoolId: member.schoolId } });
    if (!d) throw new AccessError("Classe introuvable.", 404);
  }
  return prisma.schoolAnnouncement.create({
    data: {
      schoolId: member.schoolId,
      divisionId: input.divisionId ?? null,
      title: input.title,
      body: input.body,
      authorId: member.id,
      authorName: member.name,
    },
  });
}

export async function deleteAnnouncement(member: SchoolMember, id: string) {
  assertPerm(member, "COMMUNICATION");
  const res = await prisma.schoolAnnouncement.deleteMany({ where: { id, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Annonce introuvable.", 404);
}
