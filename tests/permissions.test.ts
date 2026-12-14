/**
 * Cloisonnement entre écoles et permissions, contre la base locale (DATABASE_URL du .env).
 * Crée ses propres écoles de test (préfixe "perm-") et les supprime à la fin.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { AccessError, loadSchoolMember, type SchoolMember } from "@/lib/school/member";
import { PERM } from "@/lib/school/permissions";
import { generateToken } from "@/lib/school/tokens";
import { getDivisionForMember } from "@/lib/school/services/common";
import { getMarksGrid, saveMarks } from "@/lib/school/services/marks";
import { enrollOrTransfer, updateStudent } from "@/lib/school/services/students";
import { getStudentBalance, recordPayment, voidPayment } from "@/lib/school/services/finance";
import { saveRollCall } from "@/lib/school/services/vie-scolaire";
import { findStudentByParentToken, getPortalData, parentStudentIds } from "@/lib/school/services/portal";
import { createAnnouncement } from "@/lib/school/services/structure";

const P = `perm-${Date.now()}`;
const ids = {
  schoolA: `${P}-A`,
  schoolB: `${P}-B`,
};

type Fixture = {
  admin: SchoolMember;
  secretary: SchoolMember;
  accountant: SchoolMember;
  mathTeacher: SchoolMember;
  divisionId: string;
  mathDsId: string;
  frenchDsId: string;
  seq1Id: string;
  seq2Id: string;
  studentId: string;
  student2Id: string;
  parentToken: string;
};

const fx: Record<"A" | "B", Fixture> = {} as Record<"A" | "B", Fixture>;

async function createUser(schoolId: string, role: SchoolMember["role"], key: string): Promise<SchoolMember> {
  const u = await prisma.user.create({
    data: { email: `${P}-${key}@test.local`, name: `${role} ${key}`, role, schoolId },
  });
  return { id: u.id, name: u.name, email: u.email, role: u.role, schoolId };
}

async function buildSchool(key: "A" | "B") {
  const schoolId = ids[`school${key}`];
  await prisma.school.create({ data: { id: schoolId, name: `École ${key}`, plan: "GRAND_ETABLISSEMENT", planExpiresAt: new Date(Date.now() + 86400e3 * 30) } });
  const admin = await createUser(schoolId, "SCHOOL_ADMIN", `${key}-admin`);
  const secretary = await createUser(schoolId, "SECRETARY", `${key}-sec`);
  const accountant = await createUser(schoolId, "ACCOUNTANT", `${key}-acc`);
  const mathTeacher = await createUser(schoolId, "TEACHER", `${key}-math`);
  const frenchTeacher = await createUser(schoolId, "TEACHER", `${key}-fra`);
  const year = await prisma.academicYear.create({
    data: { schoolId, name: "2026-2027", startDate: new Date("2026-09-07"), endDate: new Date("2027-06-30"), isActive: true },
  });
  const term = await prisma.term.create({ data: { schoolId, academicYearId: year.id, number: 1, name: "Trimestre 1" } });
  const seq1 = await prisma.sequence.create({ data: { schoolId, academicYearId: year.id, termId: term.id, number: 1, name: "Séquence 1" } });
  const seq2 = await prisma.sequence.create({ data: { schoolId, academicYearId: year.id, termId: term.id, number: 2, name: "Séquence 2", locked: true } });
  const level = await prisma.level.create({ data: { schoolId, name: "6e", order: 1 } });
  const division = await prisma.division.create({ data: { schoolId, academicYearId: year.id, levelId: level.id, name: `6e ${key}` } });
  const math = await prisma.subject.create({ data: { schoolId, name: "Mathématiques", code: "MATH" } });
  const fra = await prisma.subject.create({ data: { schoolId, name: "Français", code: "FRA" } });
  const mathDs = await prisma.divisionSubject.create({ data: { schoolId, divisionId: division.id, subjectId: math.id, coefficient: 4, teacherId: mathTeacher.id } });
  const frenchDs = await prisma.divisionSubject.create({ data: { schoolId, divisionId: division.id, subjectId: fra.id, coefficient: 3, teacherId: frenchTeacher.id } });
  const mk = async (n: number) => {
    const s = await prisma.student.create({
      data: { schoolId, matricule: `${key}26000${n}`, lastName: `ELEVE${n}`, firstNames: key, sex: "F", parentToken: generateToken(), cardToken: generateToken() },
    });
    await prisma.divisionEnrollment.create({ data: { schoolId, studentId: s.id, academicYearId: year.id, divisionId: division.id } });
    return s;
  };
  const s1 = await mk(1);
  const s2 = await mk(2);
  await prisma.feeItem.create({
    data: { schoolId, academicYearId: year.id, levelId: level.id, type: "TRANCHE_1", label: "Tranche 1", amount: 30000, dueDate: new Date("2026-10-15") },
  });
  fx[key] = {
    admin,
    secretary,
    accountant,
    mathTeacher,
    divisionId: division.id,
    mathDsId: mathDs.id,
    frenchDsId: frenchDs.id,
    seq1Id: seq1.id,
    seq2Id: seq2.id,
    studentId: s1.id,
    student2Id: s2.id,
    parentToken: s1.parentToken,
  };
}

async function expectDenied(p: Promise<unknown>) {
  await expect(p).rejects.toBeInstanceOf(AccessError);
}

beforeAll(async () => {
  await buildSchool("A");
  await buildSchool("B");
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: P } } });
  await prisma.school.deleteMany({ where: { id: { in: [ids.schoolA, ids.schoolB] } } });
  await prisma.$disconnect();
});

describe("requireSchoolMember / loadSchoolMember (relecture en base)", () => {
  it("refuse un rôle hors du groupe de permission", async () => {
    expect(await loadSchoolMember(fx.A.secretary.id, PERM.FINANCE)).toBeNull();
    expect(await loadSchoolMember(fx.A.accountant.id, PERM.SCOLARITE)).toBeNull();
    expect(await loadSchoolMember(fx.A.mathTeacher.id, PERM.FINANCE)).toBeNull();
    expect(await loadSchoolMember(fx.A.accountant.id, PERM.FINANCE)).toMatchObject({ schoolId: ids.schoolA });
  });
  it("un JWT périmé ne suffit pas : le rôle et l'école sont relus en base", async () => {
    const u = await createUser(ids.schoolA, "ACCOUNTANT", "stale");
    expect(await loadSchoolMember(u.id, PERM.FINANCE)).not.toBeNull();
    await prisma.user.update({ where: { id: u.id }, data: { role: "PARENT" } });
    expect(await loadSchoolMember(u.id, PERM.FINANCE)).toBeNull();
    await prisma.user.update({ where: { id: u.id }, data: { role: "ACCOUNTANT", schoolId: null } });
    expect(await loadSchoolMember(u.id, PERM.FINANCE)).toBeNull();
  });
});

describe("cloisonnement entre écoles", () => {
  it("l'école A ne peut pas lire une classe de l'école B", async () => {
    await expectDenied(getDivisionForMember(fx.A.admin, fx.B.divisionId, "read"));
    await expectDenied(getMarksGrid(fx.A.admin, fx.B.mathDsId, fx.B.seq1Id));
  });
  it("l'école A ne peut pas modifier un élève de l'école B", async () => {
    await expectDenied(
      updateStudent(fx.A.secretary, fx.B.studentId, {
        lastName: "PIRATE",
        firstNames: "X",
        sex: "M",
        nationality: "Camerounaise",
        birthDate: undefined,
        birthPlace: undefined,
        notes: undefined,
        status: "ACTIF",
      })
    );
    const s = await prisma.student.findUniqueOrThrow({ where: { id: fx.B.studentId } });
    expect(s.lastName).toBe("ELEVE1");
  });
  it("l'école A ne peut pas inscrire un élève B dans sa classe, ni l'inverse", async () => {
    await expectDenied(enrollOrTransfer(fx.A.secretary, { studentId: fx.B.studentId, divisionId: fx.A.divisionId, repeating: false }));
    await expectDenied(enrollOrTransfer(fx.A.secretary, { studentId: fx.A.studentId, divisionId: fx.B.divisionId, repeating: false }));
  });
  it("l'économe A ne peut pas encaisser ni annuler pour l'école B", async () => {
    await expectDenied(
      recordPayment(fx.A.accountant, { studentId: fx.B.studentId, amount: 5000, paidAt: "2026-12-01", method: "ESPECES", reference: undefined, note: undefined })
    );
    const pB = await recordPayment(fx.B.accountant, { studentId: fx.B.studentId, amount: 5000, paidAt: "2026-12-01", method: "ESPECES", reference: undefined, note: undefined });
    await expectDenied(voidPayment(fx.A.accountant, pB.id, "test"));
    const still = await prisma.feePayment.findUniqueOrThrow({ where: { id: pB.id } });
    expect(still.voidedAt).toBeNull();
    // le solde B n'est pas visible en filtrant par l'école A
    const balA = await getStudentBalance(ids.schoolA, fx.B.studentId, (await prisma.academicYear.findFirstOrThrow({ where: { schoolId: ids.schoolB } })).id);
    expect(balA.payments).toHaveLength(0);
  });
  it("l'école A ne peut pas saisir de notes ni faire l'appel pour l'école B", async () => {
    await expectDenied(saveMarks(fx.A.admin, { divisionSubjectId: fx.B.mathDsId, sequenceId: fx.B.seq1Id, entries: [{ studentId: fx.B.studentId, raw: "20" }] }));
    await expectDenied(saveMarks(fx.A.admin, { divisionSubjectId: fx.A.mathDsId, sequenceId: fx.A.seq1Id, entries: [{ studentId: fx.B.studentId, raw: "20" }] }));
    await expectDenied(saveRollCall(fx.A.secretary, { divisionId: fx.B.divisionId, date: "2026-12-01", session: "Matin", entries: [] }));
    expect(await prisma.mark.count({ where: { studentId: fx.B.studentId } })).toBe(0);
  });
  it("une annonce ne peut pas viser une classe d'une autre école", async () => {
    await expectDenied(createAnnouncement(fx.A.secretary, { title: "Test", body: "Bonjour", divisionId: fx.B.divisionId }));
  });
  it("le lien parent ne donne accès qu'à l'élève concerné", async () => {
    const s = await findStudentByParentToken(fx.A.parentToken);
    expect(s?.id).toBe(fx.A.studentId);
    expect(await findStudentByParentToken(generateToken())).toBeNull();
    expect(await findStudentByParentToken("court")).toBeNull();
    const data = await getPortalData(fx.A.studentId);
    expect(data.student.id).toBe(fx.A.studentId);
    // le portail ne contient que les notes / paiements de cet élève
    if (data.year) {
      expect(data.finance.payments.every((p) => p.studentId === fx.A.studentId)).toBe(true);
    }
  });
  it("un parent ne voit que les enfants qui lui sont liés", async () => {
    const parent = await prisma.user.create({ data: { email: `${P}-parent@test.local`, name: "Parent", role: "PARENT" } });
    await prisma.studentGuardian.create({
      data: { schoolId: ids.schoolA, studentId: fx.A.studentId, name: "Parent", relation: "Mère", userId: parent.id },
    });
    expect(await parentStudentIds(parent.id)).toEqual([fx.A.studentId]);
  });
});

describe("enseignant : uniquement ses matières", () => {
  it("peut saisir les notes de sa matière", async () => {
    const res = await saveMarks(fx.A.mathTeacher, {
      divisionSubjectId: fx.A.mathDsId,
      sequenceId: fx.A.seq1Id,
      entries: [
        { studentId: fx.A.studentId, raw: "14,5" },
        { studentId: fx.A.student2Id, raw: "abs" },
      ],
    });
    expect(res.saved).toBe(2);
    const marks = await prisma.mark.findMany({ where: { divisionSubjectId: fx.A.mathDsId }, orderBy: { studentId: "asc" } });
    expect(marks.map((m) => [m.kind, m.value]).sort()).toEqual([["ABS", null], ["NOTE", 14.5]].sort());
  });
  it("ne peut ni lire ni saisir les notes d'une matière qui ne lui est pas attribuée", async () => {
    await expectDenied(getMarksGrid(fx.A.mathTeacher, fx.A.frenchDsId, fx.A.seq1Id));
    await expectDenied(
      saveMarks(fx.A.mathTeacher, { divisionSubjectId: fx.A.frenchDsId, sequenceId: fx.A.seq1Id, entries: [{ studentId: fx.A.studentId, raw: "20" }] })
    );
    expect(await prisma.mark.count({ where: { divisionSubjectId: fx.A.frenchDsId } })).toBe(0);
  });
  it("séquence verrouillée : refus pour l'enseignant, autorisé pour la direction", async () => {
    await expect(
      saveMarks(fx.A.mathTeacher, { divisionSubjectId: fx.A.mathDsId, sequenceId: fx.A.seq2Id, entries: [{ studentId: fx.A.studentId, raw: "12" }] })
    ).rejects.toThrow(/verrouillée/);
    const res = await saveMarks(fx.A.admin, { divisionSubjectId: fx.A.mathDsId, sequenceId: fx.A.seq2Id, entries: [{ studentId: fx.A.studentId, raw: "12" }] });
    expect(res.saved).toBe(1);
  });
  it("refuse une note hors barème", async () => {
    await expect(
      saveMarks(fx.A.mathTeacher, { divisionSubjectId: fx.A.mathDsId, sequenceId: fx.A.seq1Id, entries: [{ studentId: fx.A.studentId, raw: "25" }] })
    ).rejects.toThrow(/entre 0 et 20/);
  });
  it("ne peut pas faire l'appel d'une classe où il n'enseigne pas", async () => {
    const otherTeacher = await createUser(ids.schoolA, "TEACHER", "noclass");
    await expectDenied(saveRollCall(otherTeacher, { divisionId: fx.A.divisionId, date: "2026-12-01", session: "Matin", entries: [] }));
    const ok = await saveRollCall(fx.A.mathTeacher, {
      divisionId: fx.A.divisionId,
      date: "2026-12-01",
      session: "Matin",
      entries: [{ studentId: fx.A.studentId, status: "ABSENT", hours: 4 }],
    });
    expect(ok.absent).toBe(1);
  });
  it("le secrétariat ne peut pas encaisser (défense en profondeur dans le service)", async () => {
    await expectDenied(
      recordPayment(fx.A.secretary, { studentId: fx.A.studentId, amount: 1000, paidAt: "2026-12-01", method: "ESPECES", reference: undefined, note: undefined })
    );
  });
});
