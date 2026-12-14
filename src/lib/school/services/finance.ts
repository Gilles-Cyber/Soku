import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AccessError, ValidationError, type SchoolMember } from "@/lib/school/member";
import {
  collectionRate,
  computeStudentBalance,
  formatReceiptNumber,
  overdueAmount,
  overdueItems,
  type StudentBalance,
} from "@/lib/school/fees";
import { assertPerm, parseIsoDate, requireActiveYear } from "@/lib/school/services/common";
import type { discountSchema, feeItemSchema, paymentSchema } from "@/lib/validators/school";

/** Solde d'un élève pour une année (rubriques du niveau de sa classe, remises, paiements non annulés). */
export async function getStudentBalance(schoolId: string, studentId: string, academicYearId: string) {
  const enrollment = await prisma.divisionEnrollment.findUnique({
    where: { studentId_academicYearId: { studentId, academicYearId } },
    include: { division: { include: { level: true } } },
  });
  const [items, discounts, payments] = await Promise.all([
    enrollment
      ? prisma.feeItem.findMany({
          where: { schoolId, academicYearId, levelId: enrollment.division.levelId },
          orderBy: [{ dueDate: "asc" }, { order: "asc" }],
        })
      : Promise.resolve([]),
    prisma.studentDiscount.findMany({ where: { schoolId, studentId, academicYearId } }),
    prisma.feePayment.findMany({
      where: { schoolId, studentId, academicYearId, voidedAt: null },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  const balance = computeStudentBalance(
    items.map((i) => ({ id: i.id, type: i.type, label: i.label, amount: i.amount, dueDate: i.dueDate, order: i.order })),
    discounts.map((d) => ({ id: d.id, kind: d.kind, value: d.value, feeItemType: d.feeItemType })),
    payments.map((p) => ({ id: p.id, amount: p.amount, paidAt: p.paidAt }))
  );
  return { enrollment, items, discounts, payments, balance };
}

async function loadStudentInSchool(member: SchoolMember, studentId: string) {
  const s = await prisma.student.findFirst({ where: { id: studentId, schoolId: member.schoolId } });
  if (!s) throw new AccessError("Élève introuvable.", 404);
  return s;
}

/** Enregistre un paiement avec numéro de reçu auto-incrémenté. Réservé économat / direction. */
export async function recordPayment(member: SchoolMember, input: z.infer<typeof paymentSchema>) {
  assertPerm(member, "FINANCE");
  const year = await requireActiveYear(member.schoolId);
  await loadStudentInSchool(member, input.studentId);
  const paidAt = parseIsoDate(input.paidAt);
  if (paidAt.getTime() > Date.now() + 24 * 3600 * 1000) throw new ValidationError("Date de paiement dans le futur.");
  return prisma.$transaction(async (tx) => {
    const school = await tx.school.update({
      where: { id: member.schoolId },
      data: { receiptCounter: { increment: 1 } },
      select: { receiptCounter: true },
    });
    return tx.feePayment.create({
      data: {
        schoolId: member.schoolId,
        studentId: input.studentId,
        academicYearId: year.id,
        amount: input.amount,
        paidAt,
        method: input.method,
        reference: input.reference ?? null,
        note: input.note ?? null,
        receiptNumber: formatReceiptNumber(paidAt.getUTCFullYear(), school.receiptCounter),
        receivedById: member.id,
        receivedByName: member.name,
      },
    });
  });
}

export async function voidPayment(member: SchoolMember, paymentId: string, reason: string) {
  assertPerm(member, "FINANCE");
  const res = await prisma.feePayment.updateMany({
    where: { id: paymentId, schoolId: member.schoolId, voidedAt: null },
    data: { voidedAt: new Date(), voidReason: reason, voidedById: member.id },
  });
  if (res.count === 0) throw new AccessError("Paiement introuvable ou déjà annulé.", 404);
}

export async function addDiscount(member: SchoolMember, input: z.infer<typeof discountSchema>) {
  assertPerm(member, "FINANCE");
  const year = await requireActiveYear(member.schoolId);
  await loadStudentInSchool(member, input.studentId);
  return prisma.studentDiscount.create({
    data: {
      schoolId: member.schoolId,
      studentId: input.studentId,
      academicYearId: year.id,
      kind: input.kind,
      value: input.value,
      feeItemType: input.feeItemType,
      reason: input.reason,
      createdById: member.id,
    },
  });
}

export async function removeDiscount(member: SchoolMember, discountId: string) {
  assertPerm(member, "FINANCE");
  const res = await prisma.studentDiscount.deleteMany({ where: { id: discountId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Remise introuvable.", 404);
}

export async function addFeeItem(member: SchoolMember, input: z.infer<typeof feeItemSchema>) {
  assertPerm(member, "FINANCE");
  const year = await requireActiveYear(member.schoolId);
  const level = await prisma.level.findFirst({ where: { id: input.levelId, schoolId: member.schoolId } });
  if (!level) throw new AccessError("Niveau introuvable.", 404);
  const count = await prisma.feeItem.count({ where: { academicYearId: year.id, levelId: level.id } });
  return prisma.feeItem.create({
    data: {
      schoolId: member.schoolId,
      academicYearId: year.id,
      levelId: level.id,
      type: input.type,
      label: input.label,
      amount: input.amount,
      dueDate: parseIsoDate(input.dueDate),
      order: count,
    },
  });
}

export async function deleteFeeItem(member: SchoolMember, feeItemId: string) {
  assertPerm(member, "FINANCE");
  const res = await prisma.feeItem.deleteMany({ where: { id: feeItemId, schoolId: member.schoolId } });
  if (res.count === 0) throw new AccessError("Rubrique introuvable.", 404);
}

export type DebtorRow = {
  studentId: string;
  matricule: string;
  name: string;
  divisionId: string;
  divisionName: string;
  balance: StudentBalance;
  overdue: number;
  overdueLabels: string[];
  guardian: { name: string; whatsapp: string | null; phone: string | null } | null;
};

/**
 * Situation financière de toute l'école pour une année (en mémoire : quelques milliers d'élèves
 * au plus par établissement). Sert à la liste des débiteurs, au taux de recouvrement par classe
 * et au tableau de bord.
 */
export async function schoolFinanceOverview(schoolId: string, academicYearId: string, today = new Date()) {
  const [enrollments, items, discounts, payments] = await Promise.all([
    prisma.divisionEnrollment.findMany({
      where: { schoolId, academicYearId, status: "ACTIVE" },
      include: {
        division: { select: { id: true, name: true, levelId: true } },
        student: {
          select: {
            id: true,
            matricule: true,
            lastName: true,
            firstNames: true,
            guardians: { orderBy: { isPrimary: "desc" }, take: 1, select: { name: true, whatsapp: true, phone: true } },
          },
        },
      },
    }),
    prisma.feeItem.findMany({ where: { schoolId, academicYearId } }),
    prisma.studentDiscount.findMany({ where: { schoolId, academicYearId } }),
    prisma.feePayment.findMany({ where: { schoolId, academicYearId, voidedAt: null } }),
  ]);

  const rows: DebtorRow[] = enrollments.map((e) => {
    const levelItems = items.filter((i) => i.levelId === e.division.levelId);
    const balance = computeStudentBalance(
      levelItems.map((i) => ({ id: i.id, type: i.type, label: i.label, amount: i.amount, dueDate: i.dueDate, order: i.order })),
      discounts
        .filter((d) => d.studentId === e.studentId)
        .map((d) => ({ id: d.id, kind: d.kind, value: d.value, feeItemType: d.feeItemType })),
      payments
        .filter((p) => p.studentId === e.studentId)
        .map((p) => ({ id: p.id, amount: p.amount, paidAt: p.paidAt }))
    );
    return {
      studentId: e.studentId,
      matricule: e.student.matricule,
      name: `${e.student.lastName} ${e.student.firstNames}`,
      divisionId: e.division.id,
      divisionName: e.division.name,
      balance,
      overdue: overdueAmount(balance, today),
      overdueLabels: overdueItems(balance, today).map((i) => i.label),
      guardian: e.student.guardians[0] ?? null,
    };
  });

  const byDivision = new Map<string, { divisionId: string; name: string; due: number; paid: number; students: number; debtors: number }>();
  for (const r of rows) {
    const d = byDivision.get(r.divisionId) ?? { divisionId: r.divisionId, name: r.divisionName, due: 0, paid: 0, students: 0, debtors: 0 };
    d.due += r.balance.totalDue;
    d.paid += Math.min(r.balance.totalPaid, r.balance.totalDue);
    d.students += 1;
    if (r.balance.balance > 0) d.debtors += 1;
    byDivision.set(r.divisionId, d);
  }
  const divisions = [...byDivision.values()]
    .map((d) => ({ ...d, rate: collectionRate(d.paid, d.due) }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const totalDue = rows.reduce((s, r) => s + r.balance.totalDue, 0);
  const totalPaid = rows.reduce((s, r) => s + Math.min(r.balance.totalPaid, r.balance.totalDue), 0);
  return {
    rows,
    divisions,
    totalDue,
    totalPaid,
    totalUnpaid: rows.reduce((s, r) => s + r.balance.balance, 0),
    rate: collectionRate(totalPaid, totalDue),
  };
}
