import { prisma } from "@/lib/prisma";
import { PAYMENT_METHOD_LABEL } from "@/lib/school/fees";
import { parseIsoDate } from "@/lib/school/services/common";

/** Journal de caisse d'une journée (paiements non annulés), avec totaux par mode et par agent. */
export async function dailyCashReport(schoolId: string, isoDate: string) {
  const day = parseIsoDate(isoDate);
  const next = new Date(day.getTime() + 24 * 3600 * 1000);
  const payments = await prisma.feePayment.findMany({
    where: { schoolId, paidAt: { gte: day, lt: next } },
    include: {
      student: {
        select: {
          lastName: true,
          firstNames: true,
          matricule: true,
          enrollments: { where: { academicYear: { isActive: true } }, select: { division: { select: { name: true } } } },
        },
      },
    },
    orderBy: [{ receiptNumber: "asc" }],
  });
  const valid = payments.filter((p) => !p.voidedAt);
  const byMethod = (Object.keys(PAYMENT_METHOD_LABEL) as (keyof typeof PAYMENT_METHOD_LABEL)[]).map((m) => ({
    method: m,
    label: PAYMENT_METHOD_LABEL[m],
    count: valid.filter((p) => p.method === m).length,
    total: valid.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0),
  }));
  const agents = new Map<string, number>();
  for (const p of valid) agents.set(p.receivedByName, (agents.get(p.receivedByName) ?? 0) + p.amount);
  return {
    date: day,
    payments,
    total: valid.reduce((s, p) => s + p.amount, 0),
    count: valid.length,
    voidedCount: payments.length - valid.length,
    byMethod,
    byAgent: [...agents.entries()].map(([name, total]) => ({ name, total })),
  };
}
