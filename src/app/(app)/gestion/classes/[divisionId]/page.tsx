import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM, hasPermission } from "@/lib/school/permissions";
import { divisionStudents, fullName, getDivisionForMember } from "@/lib/school/services/common";
import {
  copyDivisionSubjectsAction,
  removeDivisionSubjectAction,
  saveDivisionAction,
  saveDivisionSubjectAction,
} from "@/lib/school/actions/structure";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, LinkButton, PageHeader, SectionTitle, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Classe" };

export default async function DivisionPage({ params }: PageProps<"/gestion/classes/[divisionId]">) {
  const { divisionId } = await params;
  const member = await requireSchoolPage(PERM.CLASSES_READ);
  const division = await guardPage(getDivisionForMember(member, divisionId, "read"));
  const canEdit = hasPermission(member.role, "STRUCTURE");
  const canScolarite = hasPermission(member.role, "SCOLARITE");

  const [subjects, students, allSubjects, teachers, levels, otherDivisions] = await Promise.all([
    prisma.divisionSubject.findMany({
      where: { divisionId },
      include: { subject: true, teacher: { select: { id: true, name: true } } },
      orderBy: [{ subject: { group: "asc" } }, { subject: { order: "asc" } }],
    }),
    divisionStudents(divisionId),
    canEdit ? prisma.subject.findMany({ where: { schoolId: member.schoolId }, orderBy: { order: "asc" } }) : [],
    canEdit
      ? prisma.user.findMany({
          where: { schoolId: member.schoolId, role: { in: ["TEACHER", "SCHOOL_ADMIN"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : [],
    canEdit ? prisma.level.findMany({ where: { schoolId: member.schoolId }, orderBy: { order: "asc" } }) : [],
    canEdit
      ? prisma.division.findMany({
          where: { schoolId: member.schoolId, academicYearId: division.academicYearId, NOT: { id: divisionId } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : [],
  ]);
  const totalCoef = subjects.reduce((s, x) => s + x.coefficient, 0);
  const boys = students.filter((s) => s.sex === "M").length;
  const isHead = division.headTeacherId === member.id;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={division.name}
        description={
          <>
            {division.level.name}
            {division.series ? ` · série ${division.series}` : ""} · {division.academicYear.name} · {students.length} élève(s) ({boys} G /{" "}
            {students.length - boys} F) · Prof. principal : {division.headTeacher?.name ?? "—"}
          </>
        }
        actions={
          <>
            {(member.role !== "TEACHER" || isHead) && (
              <LinkButton href={`/gestion/bulletins/${division.id}`}>Bulletins</LinkButton>
            )}
            <LinkButton href={`/gestion/presences/appel/${division.id}`}>Faire l&apos;appel</LinkButton>
            <LinkButton href={`/gestion/emploi-du-temps/${division.id}`}>Emploi du temps</LinkButton>
            {canScolarite && (
              <>
                <LinkButton href={`/imprimer/cartes/${division.id}`}>Cartes scolaires</LinkButton>
                <LinkButton href={`/api/gestion/eleves/export?classe=${division.id}`}>Exporter (CSV)</LinkButton>
              </>
            )}
          </>
        }
      />

      <SectionTitle>Matières et coefficients (total {totalCoef})</SectionTitle>
      {subjects.length === 0 ? (
        <EmptyState>Aucune matière pour cette classe.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Matière</th>
              <th className={th}>Coef.</th>
              <th className={th}>Enseignant</th>
              {canEdit && (
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {subjects.map((ds) => (
              <tr key={ds.id}>
                <td className={td}>
                  {ds.subject.name} <span className="text-xs text-muted-foreground">({ds.subject.code})</span>
                </td>
                <td className={td}>{ds.coefficient}</td>
                <td className={td}>{ds.teacher?.name ?? <Badge variant="warning">À attribuer</Badge>}</td>
                {canEdit && (
                  <td className={td}>
                    <ActionButton
                      action={removeDivisionSubjectAction.bind(null, ds.id, division.id)}
                      confirm={`Retirer ${ds.subject.name} de la classe ?`}
                      variant="ghost"
                    >
                      Retirer
                    </ActionButton>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {canEdit && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <details className="rounded-xl border border-border bg-card p-4" open={subjects.length === 0}>
            <summary className="cursor-pointer text-sm font-semibold">Ajouter / modifier une matière</summary>
            <ActionForm action={saveDivisionSubjectAction} submitLabel="Enregistrer" className="mt-4">
              <input type="hidden" name="divisionId" value={division.id} />
              <Field label="Matière" htmlFor="ds-subject">
                <Select id="ds-subject" name="subjectId" required>
                  {allSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Coefficient" htmlFor="ds-coef">
                <Input id="ds-coef" name="coefficient" type="number" min={1} max={20} defaultValue={2} required />
              </Field>
              <Field label="Enseignant" htmlFor="ds-teacher">
                <Select id="ds-teacher" name="teacherId" defaultValue="">
                  <option value="">—</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </ActionForm>
          </details>
          <div className="space-y-4">
            {otherDivisions.length > 0 && (
              <details className="rounded-xl border border-border bg-card p-4">
                <summary className="cursor-pointer text-sm font-semibold">Copier les matières d&apos;une autre classe</summary>
                <ActionForm action={copyDivisionSubjectsAction} submitLabel="Copier" className="mt-4">
                  <input type="hidden" name="toDivisionId" value={division.id} />
                  <Field label="Classe modèle" htmlFor="copy-from">
                    <Select id="copy-from" name="fromDivisionId">
                      {otherDivisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </ActionForm>
              </details>
            )}
            <details className="rounded-xl border border-border bg-card p-4">
              <summary className="cursor-pointer text-sm font-semibold">Modifier la classe</summary>
              <ActionForm action={saveDivisionAction} submitLabel="Enregistrer" className="mt-4">
                <input type="hidden" name="divisionId" value={division.id} />
                <input type="hidden" name="academicYearId" value={division.academicYearId} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nom" htmlFor="e-name">
                    <Input id="e-name" name="name" defaultValue={division.name} required />
                  </Field>
                  <Field label="Niveau" htmlFor="e-level">
                    <Select id="e-level" name="levelId" defaultValue={division.levelId}>
                      {levels.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Série" htmlFor="e-series">
                    <Input id="e-series" name="series" defaultValue={division.series ?? ""} />
                  </Field>
                  <Field label="Capacité" htmlFor="e-cap">
                    <Input id="e-cap" name="capacity" type="number" min={1} max={200} defaultValue={division.capacity ?? ""} />
                  </Field>
                  <Field label="Salle" htmlFor="e-room">
                    <Input id="e-room" name="room" defaultValue={division.room ?? ""} />
                  </Field>
                  <Field label="Professeur principal" htmlFor="e-head">
                    <Select id="e-head" name="headTeacherId" defaultValue={division.headTeacherId ?? ""}>
                      <option value="">—</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </ActionForm>
            </details>
          </div>
        </div>
      )}

      <SectionTitle>Élèves ({students.length})</SectionTitle>
      {students.length === 0 ? (
        <EmptyState>Aucun élève inscrit.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>#</th>
              <th className={th}>Matricule</th>
              <th className={th}>Nom et prénoms</th>
              <th className={th}>Sexe</th>
              <th className={th}>Redoublant</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s, i) => (
              <tr key={s.id}>
                <td className={td}>{i + 1}</td>
                <td className={td}>
                  <code>{s.matricule}</code>
                </td>
                <td className={td}>
                  {canScolarite ? (
                    <Link href={`/gestion/eleves/${s.id}`} className="text-primary hover:underline">
                      {fullName(s)}
                    </Link>
                  ) : (
                    fullName(s)
                  )}
                </td>
                <td className={td}>{s.sex}</td>
                <td className={td}>{s.repeating ? "Oui" : "Non"}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
