import { notFound } from "next/navigation";
import { findStudentByParentToken } from "@/lib/school/services/portal";
import { loadReceipt } from "@/lib/school/services/receipt";
import { ReceiptSheet } from "@/components/gestion/receipt-sheet";
import { PrintButton } from "@/components/gestion/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "ReÃ§u" };

export default async function ParentTokenReceiptPage({ params }: PageProps<"/p/[token]/recu/[paymentId]">) {
  const { token, paymentId } = await params;
  const student = await findStudentByParentToken(token);
  if (!student) notFound();
  const data = await loadReceipt(paymentId);
  // Le reÃ§u doit appartenir Ã  l'Ã©lÃ¨ve de ce lien.
  if (!data || data.student.id !== student.id) notFound();
  return (
    <>
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <ReceiptSheet {...data} />
    </>
  );
}
