import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { FEE_ITEM_LABEL, FEE_ITEM_TYPES, PAYMENT_METHOD_LABEL, formatXAF, overdueAmount } from "@/lib/school/fees";
import { formatDateFr, fullName, getActiveYear, toIsoDate } from "@/lib/school/services/common";
import { getStudentBalance } from "@/lib/school/services/finance";
import { whatsappLink } from "@/lib/school/phone";
import { addDiscountAction, recordPaymentAction, removeDiscountAction, voidPaymentAction } from "@/lib/school/actions/finance";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, NoActiveYear, PageHeader, SectionTitle, StatCard, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Situation financière" };

export default async function StudentFinancePage({ params }: PageProps<"/finances/eleves/[studentId]">) {
  const { studentId } = await params;
  const member = await requireSchoolPage(PERM.FINANCE);
  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId: member.schoolId },
    include: { guardians: { orderBy: { isPrimary: "desc" }, take: 1 } },
  });
  if (!student) notFound();
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const [{ enrollment, discounts, payments, balance }, voided, school] = await Promise.all([
    getStudentBalance(member.schoolId, student.id, year.id),
    prisma.feePayment.findMany({
      where: { schoolId: member.schoolId, studentId: student.id, academicYearId: year.id, voidedAt: { not: null } },
      orderBy: { paidAt: "desc" },
    }),
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId }, select: { name: true } }),
  ]);
  const now = new Date();
  const overdue = overdueAmount(balance, now);
  const g = student.guardians[0];
  const reminder = whatsappLink(
    g?.whatsapp ?? g?.phone,
    `Bonjour ${g?.name ?? ""}, ${school.name} vous rappelle que le solde des frais de scolarité de ${student.firstNames} ${student.lastName} (${enrollment?.division.name ?? ""}) s'élève à ${formatXAF(balance.balance)}${overdue > 0 ? `, dont ${formatXAF(overdue)} déjà échus` : ""}. Merci de passer à l'économat. Si le paiement a déjà été effectué, veuillez ignorer ce message.`
  );
  const allocationsByPayment = new Map(balance.payments.map((p) => [p.paymentId, p]));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={fullName(student)}
        description={`${student.matricule} · ${enrollment ? enrollment.division.name : "sans classe"} · ${year.name}`}
        actions={
          reminder && balance.balance > 0 ? (
            <a
              href={reminder}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              Relancer sur WhatsApp
            </a>
          ) : undefined
        }
      />
      {!enrollment && <EmptyState>L&apos;élève n&apos;est inscrit dans aucune classe cette année : aucun frais n&apos;est dû.</EmptyState>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total dû" value={formatXAF(balance.totalDue)} />
        <StatCard label="Payé" value={formatXAF(balance.totalPaid)} tone="secondary" />
        <StatCard label="Reste à payer" value={formatXAF(balance.balance)} tone={balance.balance > 0 ? "destructive" : "secondary"} />
        <StatCard label={balance.credit > 0 ? "Avance (trop-perçu)" : "Échu non payé"} value={formatXAF(balance.credit > 0 ? balance.credit : overdue)} tone="accent" />
      </div>

      <SectionTitle>Encaisser un paiement</SectionTitle>
      <div className="rounded-xl border border-border bg-card p-4">
        <ActionForm action={recordPaymentAction} submitLabel="Enregistrer et imprimer le reçu" pendingLabel="Enregistrement…">
          <input type="hidden" name="studentId" value={student.id} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Montant (FCFA)" htmlFor="amount">
              <Input id="amount" name="amount" type="number" min={1} step={1} required inputMode="numeric" defaultValue={balance.balance > 0 ? balance.items.find((i) => i.remaining > 0)?.remaining : undefined} />
            </Field>
            <Field label="Date" htmlFor="paidAt">
              <Input id="paidAt" name="paidAt" type="date" required defaultValue={toIsoDate(now)} max={toIsoDate(now)} />
            </Field>
            <Field label="Mode" htmlFor="method">
              <Select id="method" name="method">
                {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Référence (Mobile Money, virement)" htmlFor="reference">
              <Input id="reference" name="reference" maxLength={60} />
            </Field>
            <Field label="Observation" htmlFor="note" className="sm:col-span-2 lg:col-span-4">
              <Input id="note" name="note" maxLength={200} />
            </Field>
          </div>
        </ActionForm>
      </div>

      <SectionTitle>Échéancier</SectionTitle>
      {balance.items.length === 0 ? (
        <EmptyState>Aucune rubrique de frais pour ce niveau.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Rubrique</th>
              <th className={th}>Échéance</th>
              <th className={th}>Montant</th>
              <th className={th}>Remise</th>
              <th className={th}>Payé</th>
              <th className={th}>Reste</th>
            </tr>
          </thead>
          <tbody>
            {balance.items.map((i) => (
              <tr key={i.id}>
                <td className={td}>{i.label}</td>
                <td className={td}>
                  {formatDateFr(i.dueDate)}
                  {i.remaining > 0 && i.dueDate < now && <Badge variant="destructive" className="ml-2">Échu</Badge>}
                </td>
                <td className={td}>{formatXAF(i.original)}</td>
                <td className={td}>{i.discount > 0 ? `− ${formatXAF(i.discount)}` : "—"}</td>
                <td className={td}>{formatXAF(i.paid)}</td>
                <td className={`${td} font-semibold`}>{formatXAF(i.remaining)}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <SectionTitle>Paiements</SectionTitle>
      {payments.length === 0 && voided.length === 0 ? (
        <EmptyState>Aucun paiement.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Reçu</th>
              <th className={th}>Date</th>
              <th className={th}>Montant</th>
              <th className={th}>Mode</th>
              <th className={th}>Imputation</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {[...payments].reverse().map((p) => {
              const alloc = allocationsByPayment.get(p.id);
              return (
                <tr key={p.id}>
                  <td className={td}>
                    <Link href={`/imprimer/recu/${p.id}`} className="font-mono text-primary underline">
                      {p.receiptNumber}
                    </Link>
                  </td>
                  <td className={td}>{formatDateFr(p.paidAt)}</td>
                  <td className={td}>{formatXAF(p.amount)}</td>
                  <td className={td}>
                    {PAYMENT_METHOD_LABEL[p.method]}
                    {p.reference && <span className="block text-xs text-muted-foreground">{p.reference}</span>}
                  </td>
                  <td className={`${td} whitespace-normal text-xs`}>
                    {alloc?.allocations.map((a) => `${a.label} : ${formatXAF(a.amount)}`).join(" · ")}
                    {alloc && alloc.excess > 0 ? ` · Avance : ${formatXAF(alloc.excess)}` : ""}
                  </td>
                  <td className={td}>
                    <details>
                      <summary className="cursor-pointer text-xs text-destructive">Annuler</summary>
                      <ActionForm action={voidPaymentAction} submitLabel="Confirmer l'annulation" submitSize="sm" submitVariant="outline" className="mt-2 w-56">
                        <input type="hidden" name="paymentId" value={p.id} />
                        <label htmlFor={`v-${p.id}`} className="sr-only">
                          Motif d&apos;annulation
                        </label>
                        <Input id={`v-${p.id}`} name="reason" placeholder="Motif (obligatoire)" required minLength={3} maxLength={200} />
                      </ActionForm>
                    </details>
                  </td>
                </tr>
              );
            })}
            {voided.map((p) => (
              <tr key={p.id} className="text-muted-foreground">
                <td className={`${td} font-mono line-through`}>{p.receiptNumber}</td>
                <td className={td}>{formatDateFr(p.paidAt)}</td>
                <td className={`${td} line-through`}>{formatXAF(p.amount)}</td>
                <td className={td}>{PAYMENT_METHOD_LABEL[p.method]}</td>
                <td className={`${td} whitespace-normal text-xs`} colSpan={2}>
                  Annulé le {formatDateFr(p.voidedAt)} : {p.voidReason}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <SectionTitle>Remises et bourses</SectionTitle>
      {discounts.length > 0 && (
        <ul className="mb-3 space-y-2">
          {discounts.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 text-sm">
              <span>
                <strong>{d.kind === "PERCENT" ? `${d.value} %` : formatXAF(d.value)}</strong> sur{" "}
                {d.feeItemType ? FEE_ITEM_LABEL[d.feeItemType] : "l'ensemble des frais"} — {d.reason}
              </span>
              <ActionButton action={removeDiscountAction.bind(null, d.id)} variant="ghost" confirm="Supprimer cette remise ?">
                Supprimer
              </ActionButton>
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Accorder une remise ou une bourse</summary>
        <ActionForm action={addDiscountAction} submitLabel="Accorder" resetOnSuccess className="mt-3">
          <input type="hidden" name="studentId" value={student.id} />
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Type" htmlFor="kind">
              <Select id="kind" name="kind">
                <option value="PERCENT">Pourcentage</option>
                <option value="AMOUNT">Montant fixe</option>
              </Select>
            </Field>
            <Field label="Valeur (% ou FCFA)" htmlFor="value">
              <Input id="value" name="value" type="number" min={1} step={1} required />
            </Field>
            <Field label="Rubrique" htmlFor="feeItemType">
              <Select id="feeItemType" name="feeItemType" defaultValue="">
                <option value="">Toutes</option>
                {FEE_ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {FEE_ITEM_LABEL[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Motif" htmlFor="reason">
              <Input id="reason" name="reason" required maxLength={120} placeholder="Bourse, enfant du personnel…" />
            </Field>
          </div>
        </ActionForm>
      </details>
    </div>
  );
}
