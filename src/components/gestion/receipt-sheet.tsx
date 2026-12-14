import type { FeePayment, School, Student } from "@prisma/client";
import { PAYMENT_METHOD_LABEL, amountInWords, formatXAF, type PaymentAllocation } from "@/lib/school/fees";
import { formatDateFr, fullName } from "@/lib/school/services/common";
import { DocumentHeader } from "@/components/gestion/document-header";

/** Reçu de paiement (deux exemplaires sur une page A4 : élève et souche). */
export function ReceiptSheet({
  school,
  payment,
  student,
  divisionName,
  yearName,
  allocation,
  balanceAfter,
}: {
  school: School;
  payment: FeePayment;
  student: Student;
  divisionName: string;
  yearName: string;
  allocation: PaymentAllocation | undefined;
  balanceAfter: number;
}) {
  const copy = (label: string) => (
    <section className="relative border border-black p-4 avoid-break">
      {payment.voidedAt && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-black uppercase text-red-600/30" aria-label="Reçu annulé">
          Annulé
        </p>
      )}
      <DocumentHeader school={school} />
      <div className="mt-3 flex items-baseline justify-between">
        <h1 className="text-base font-bold uppercase">Reçu de paiement N° {payment.receiptNumber}</h1>
        <span className="text-xs italic">{label}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <div>
          <dt className="inline font-semibold">Date : </dt>
          <dd className="inline">{formatDateFr(payment.paidAt)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Année scolaire : </dt>
          <dd className="inline">{yearName}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Élève : </dt>
          <dd className="inline">{fullName(student)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Matricule / classe : </dt>
          <dd className="inline">
            {student.matricule} · {divisionName}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Mode : </dt>
          <dd className="inline">
            {PAYMENT_METHOD_LABEL[payment.method]}
            {payment.reference ? ` (réf. ${payment.reference})` : ""}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Encaissé par : </dt>
          <dd className="inline">{payment.receivedByName}</dd>
        </div>
      </dl>
      <p className="mt-3 border-y border-black py-2 text-center text-lg font-bold">{formatXAF(payment.amount)}</p>
      <p className="mt-1 text-sm">
        Arrêté le présent reçu à la somme de <strong>{amountInWords(payment.amount)} francs CFA</strong>.
      </p>
      {allocation && allocation.allocations.length > 0 && (
        <p className="mt-1 text-sm">
          Imputation : {allocation.allocations.map((a) => `${a.label} ${formatXAF(a.amount)}`).join(" · ")}
          {allocation.excess > 0 ? ` · Avance ${formatXAF(allocation.excess)}` : ""}
        </p>
      )}
      <p className="mt-1 text-sm">Reste à payer à ce jour : {formatXAF(balanceAfter)}</p>
      {payment.note && <p className="mt-1 text-sm">Observation : {payment.note}</p>}
      {payment.voidedAt && (
        <p className="mt-1 text-sm font-semibold text-red-700">
          Reçu annulé le {formatDateFr(payment.voidedAt)} : {payment.voidReason}
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <div className="h-16 w-56 border border-black p-1 text-center text-xs">Cachet et signature</div>
      </div>
    </section>
  );
  return (
    <article className="mx-auto max-w-[210mm] space-y-6 bg-white p-6 text-black shadow-md print:space-y-4 print:p-0 print:shadow-none">
      {copy("Exemplaire parent / élève")}
      <hr className="border-dashed border-black" aria-hidden />
      {copy("Souche établissement")}
    </article>
  );
}
