import { prisma } from "@/lib/prisma";
import { getStudentBalance } from "@/lib/school/services/finance";

/** Données d'un reçu. L'appelant DOIT avoir vérifié le droit de voir l'élève concerné. */
export async function loadReceipt(paymentId: string) {
  const payment = await prisma.feePayment.findUnique({
    where: { id: paymentId },
    include: { student: true, academicYear: true, school: true },
  });
  if (!payment) return null;
  const { enrollment, balance } = await getStudentBalance(payment.schoolId, payment.studentId, payment.academicYearId);
  return {
    payment,
    student: payment.student,
    school: payment.school,
    yearName: payment.academicYear.name,
    divisionName: enrollment?.division.name ?? "—",
    allocation: balance.payments.find((p) => p.paymentId === payment.id),
    balanceAfter: balance.balance,
  };
}
