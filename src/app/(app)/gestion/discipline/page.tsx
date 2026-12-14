import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatDateFr, fullName, getActiveYear, toIsoDate } from "@/lib/school/services/common";
import { DISCIPLINE_LABEL } from "@/lib/school/services/vie-scolaire";
import { createDisciplineAction, deleteDisciplineAction } from "@/lib/school/actions/vie-scolaire";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, NoActiveYear, PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Discipline" };

export default async function DisciplinePage() {
  const member = await requireSchoolPage(PERM.DISCIPLINE);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const [records, enrollments] = await Promise.all([
    prisma.disciplineRecord.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id },
      include: { student: { include: { enrollments: { where: { academicYearId: year.id }, include: { division: { select: { name: true } } } } } } },
      orderBy: { date: "desc" },
      take: 200,
    }),
    prisma.divisionEnrollment.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id, status: "ACTIVE" },
      include: { student: true, division: { select: { name: true } } },
    }),
  ]);
  enrollments.sort((a, b) => a.division.name.localeCompare(b.division.name, "fr") || a.student.lastName.localeCompare(b.student.lastName, "fr"));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Discipline" description="Sanctions de l'année : visibles par les parents sur leur portail et reprises sur le bulletin." />

      <details className="mb-6 rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Enregistrer une sanction</summary>
        <ActionForm action={createDisciplineAction} submitLabel="Enregistrer" resetOnSuccess className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Élève" htmlFor="studentId" className="sm:col-span-2">
              <Select id="studentId" name="studentId" required defaultValue="">
                <option value="" disabled>
                  Choisir un élève
                </option>
                {enrollments.map((e) => (
                  <option key={e.studentId} value={e.studentId}>
                    {e.division.name} — {fullName(e.student)} ({e.student.matricule})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sanction" htmlFor="type">
              <Select id="type" name="type" required>
                {Object.entries(DISCIPLINE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date" htmlFor="date">
              <Input id="date" name="date" type="date" required defaultValue={toIsoDate(new Date())} />
            </Field>
            <Field label="Motif" htmlFor="reason" className="sm:col-span-2">
              <Textarea id="reason" name="reason" required minLength={3} maxLength={500} rows={2} />
            </Field>
            <Field label="Décidée par" htmlFor="decidedBy" hint="Ex. Surveillant général, Conseil de discipline">
              <Input id="decidedBy" name="decidedBy" required defaultValue={member.name} />
            </Field>
            <Field label="Heures (consigne / retenue)" htmlFor="hours">
              <Input id="hours" name="hours" type="number" min={1} max={100} />
            </Field>
            <Field label="Début (exclusion temporaire)" htmlFor="startDate">
              <Input id="startDate" name="startDate" type="date" />
            </Field>
            <Field label="Fin (exclusion temporaire)" htmlFor="endDate">
              <Input id="endDate" name="endDate" type="date" />
            </Field>
          </div>
        </ActionForm>
      </details>

      <SectionTitle>Sanctions {year.name}</SectionTitle>
      {records.length === 0 ? (
        <EmptyState>Aucune sanction enregistrée.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Date</th>
              <th className={th}>Élève</th>
              <th className={th}>Sanction</th>
              <th className={th}>Motif</th>
              <th className={th}>Décidée par</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td className={td}>{formatDateFr(r.date)}</td>
                <td className={td}>
                  {fullName(r.student)}
                  <span className="block text-xs text-muted-foreground">{r.student.enrollments[0]?.division.name ?? ""}</span>
                </td>
                <td className={td}>
                  <Badge variant={r.type.startsWith("EXCLUSION") ? "destructive" : "warning"}>{DISCIPLINE_LABEL[r.type]}</Badge>
                  {r.type === "EXCLUSION_TEMPORAIRE" && (
                    <span className="block text-xs">
                      du {formatDateFr(r.startDate)} au {formatDateFr(r.endDate)}
                    </span>
                  )}
                  {r.hours ? <span className="block text-xs">{r.hours} h</span> : null}
                </td>
                <td className={`${td} max-w-xs whitespace-normal`}>{r.reason}</td>
                <td className={td}>{r.decidedBy}</td>
                <td className={td}>
                  <ActionButton action={deleteDisciplineAction.bind(null, r.id)} variant="ghost" confirm="Supprimer cette sanction ?">
                    Supprimer
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
