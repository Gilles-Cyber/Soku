import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PERM } from "@/lib/school/permissions";
import { loadReceipt } from "@/lib/school/services/receipt";
import { canUserViewStudent } from "@/lib/school/services/portal";
import { ReceiptSheet } from "@/components/gestion/receipt-sheet";
import { Notice } from "@/components/gestion/ui";

export const metadata = { title: "Reçu" };

/** Reçu : économat / direction de l'école, ou parent lié / élève concerné. */
export default async function PrintReceiptPage({ params, searchParams }: PageProps<"/imprimer/recu/[paymentId]">) {
  const { paymentId } = await params;
  const sp = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const data = await loadReceipt(paymentId);
  if (!data || !(await canUserViewStudent(session.user.id, data.student.id, PERM.FINANCE))) notFound();
  return (
    <>
      {sp.nouveau === "1" && (
        <div className="mx-auto max-w-[210mm] print:hidden">
          <Notice tone="success">Paiement enregistré. Imprimez le reçu et remettez l&apos;exemplaire au parent.</Notice>
        </div>
      )}
      <ReceiptSheet {...data} />
    </>
  );
}
