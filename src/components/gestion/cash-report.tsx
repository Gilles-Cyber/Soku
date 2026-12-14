import type { dailyCashReport } from "@/lib/school/services/cash";
import { PAYMENT_METHOD_LABEL, formatXAF } from "@/lib/school/fees";
import { fullName } from "@/lib/school/services/common";

type Report = Awaited<ReturnType<typeof dailyCashReport>>;

const cell = "border border-border px-2 py-1 print:border-black";

/** Journal de caisse du jour (Ã©cran et impression). */
export function CashReport({ report }: { report: Report }) {
  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <table className="w-full border-collapse">
          <caption className="mb-1 text-left font-semibold">Totaux par mode de paiement</caption>
          <tbody>
            {report.byMethod.map((m) => (
              <tr key={m.method}>
                <th scope="row" className={`${cell} text-left font-normal`}>
                  {m.label} ({m.count})
                </th>
                <td className={`${cell} text-right tabular-nums`}>{formatXAF(m.total)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <th scope="row" className={`${cell} text-left`}>
                Total encaissÃ© ({report.count})
              </th>
              <td className={`${cell} text-right tabular-nums`}>{formatXAF(report.total)}</td>
            </tr>
          </tbody>
        </table>
        <table className="w-full border-collapse">
          <caption className="mb-1 text-left font-semibold">Par agent encaisseur</caption>
          <tbody>
            {report.byAgent.length === 0 && (
              <tr>
                <td className={cell}>â€”</td>
              </tr>
            )}
            {report.byAgent.map((a) => (
              <tr key={a.name}>
                <th scope="row" className={`${cell} text-left font-normal`}>
                  {a.name}
                </th>
                <td className={`${cell} text-right tabular-nums`}>{formatXAF(a.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse">
          <caption className="mb-1 text-left font-semibold">DÃ©tail des reÃ§us</caption>
          <thead>
            <tr className="bg-muted/60 print:bg-transparent">
              <th className={cell}>ReÃ§u</th>
              <th className={cell}>Ã‰lÃ¨ve</th>
              <th className={cell}>Classe</th>
              <th className={cell}>Mode</th>
              <th className={cell}>RÃ©fÃ©rence</th>
              <th className={cell}>Montant</th>
              <th className={cell}>EncaissÃ© par</th>
            </tr>
          </thead>
          <tbody>
            {report.payments.length === 0 && (
              <tr>
                <td className={cell} colSpan={7}>
                  Aucun paiement ce jour.
                </td>
              </tr>
            )}
            {report.payments.map((p) => (
              <tr key={p.id} className={p.voidedAt ? "text-muted-foreground line-through" : undefined}>
                <td className={`${cell} font-mono`}>{p.receiptNumber}</td>
                <td className={cell}>
                  {fullName(p.student)} ({p.student.matricule})
                </td>
                <td className={cell}>{p.student.enrollments[0]?.division.name ?? "â€”"}</td>
                <td className={cell}>{PAYMENT_METHOD_LABEL[p.method]}</td>
                <td className={cell}>{p.reference ?? ""}</td>
                <td className={`${cell} text-right tabular-nums`}>{formatXAF(p.amount)}</td>
                <td className={cell}>
                  {p.receivedByName}
                  {p.voidedAt ? " (annulÃ©)" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.voidedCount > 0 && <p className="text-xs">{report.voidedCount} reÃ§u(s) annulÃ©(s), exclu(s) des totaux.</p>}
    </div>
  );
}
