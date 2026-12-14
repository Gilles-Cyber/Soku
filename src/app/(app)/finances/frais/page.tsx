import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { FEE_ITEM_LABEL, FEE_ITEM_TYPES, formatXAF } from "@/lib/school/fees";
import { formatDateFr, getActiveYear } from "@/lib/school/services/common";
import { addFeeItemAction, deleteFeeItemAction } from "@/lib/school/actions/finance";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, NoActiveYear, PageHeader, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Frais par niveau" };

export default async function FeeStructurePage() {
  const member = await requireSchoolPage(PERM.FINANCE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const levels = await prisma.level.findMany({
    where: { schoolId: member.schoolId },
    orderBy: { order: "asc" },
    include: { feeItems: { where: { academicYearId: year.id }, orderBy: [{ dueDate: "asc" }, { order: "asc" }] } },
  });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Frais de scolarité par niveau"
        description={`Année ${year.name}. Les paiements sont imputés automatiquement sur la rubrique la plus ancienne non soldée.`}
      />
      {levels.length === 0 ? (
        <EmptyState>Aucun niveau : la direction doit d&apos;abord créer les niveaux.</EmptyState>
      ) : (
        <div className="space-y-6">
          {levels.map((l) => {
            const total = l.feeItems.reduce((s, f) => s + f.amount, 0);
            return (
              <section key={l.id} aria-labelledby={`lvl-${l.id}`}>
                <h2 id={`lvl-${l.id}`} className="mb-2 font-display text-lg font-bold">
                  {l.name} <span className="text-sm font-normal text-muted-foreground">· total {formatXAF(total)}</span>
                </h2>
                {l.feeItems.length > 0 && (
                  <TableWrap>
                    <thead>
                      <tr>
                        <th className={th}>Rubrique</th>
                        <th className={th}>Type</th>
                        <th className={th}>Montant</th>
                        <th className={th}>Échéance</th>
                        <th className={th}>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {l.feeItems.map((f) => (
                        <tr key={f.id}>
                          <td className={td}>{f.label}</td>
                          <td className={td}>{FEE_ITEM_LABEL[f.type]}</td>
                          <td className={td}>{formatXAF(f.amount)}</td>
                          <td className={td}>{formatDateFr(f.dueDate)}</td>
                          <td className={td}>
                            <ActionButton
                              action={deleteFeeItemAction.bind(null, f.id)}
                              variant="ghost"
                              confirm={`Supprimer « ${f.label} » pour ${l.name} ? Les soldes des élèves seront recalculés.`}
                            >
                              Supprimer
                            </ActionButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableWrap>
                )}
                <details className="mt-2 rounded-xl border border-border bg-card p-3">
                  <summary className="cursor-pointer text-sm font-medium">Ajouter une rubrique pour {l.name}</summary>
                  <ActionForm action={addFeeItemAction} submitLabel="Ajouter" resetOnSuccess className="mt-3">
                    <input type="hidden" name="levelId" value={l.id} />
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Field label="Type" htmlFor={`t-${l.id}`}>
                        <Select id={`t-${l.id}`} name="type">
                          {FEE_ITEM_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {FEE_ITEM_LABEL[t]}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Libellé" htmlFor={`lb-${l.id}`}>
                        <Input id={`lb-${l.id}`} name="label" required maxLength={60} placeholder="Tranche 1" />
                      </Field>
                      <Field label="Montant (FCFA)" htmlFor={`a-${l.id}`}>
                        <Input id={`a-${l.id}`} name="amount" type="number" min={1} step={1} required inputMode="numeric" />
                      </Field>
                      <Field label="Échéance" htmlFor={`d-${l.id}`}>
                        <Input id={`d-${l.id}`} name="dueDate" type="date" required />
                      </Field>
                    </div>
                  </ActionForm>
                </details>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
