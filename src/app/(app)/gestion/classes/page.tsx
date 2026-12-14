import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM, hasPermission } from "@/lib/school/permissions";
import { getActiveYear, teacherDivisionIds } from "@/lib/school/services/common";
import { saveDivisionAction } from "@/lib/school/actions/structure";
import { ActionForm } from "@/components/gestion/action-form";
import { EmptyState, Field, NoActiveYear, PageHeader, TableWrap, td, th } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Classes" };

export default async function DivisionsPage() {
  const member = await requireSchoolPage(PERM.CLASSES_READ);
  const year = await getActiveYear(member.schoolId);
  const canEdit = hasPermission(member.role, "STRUCTURE");
  if (!year) {
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Classes" />
        <NoActiveYear canCreate={canEdit} />
      </div>
    );
  }
  const onlyIds = member.role === "TEACHER" ? await teacherDivisionIds(member.schoolId, member.id, year.id) : null;
  const [divisions, levels, teachers] = await Promise.all([
    prisma.division.findMany({
      where: { schoolId: member.schoolId, academicYearId: year.id, ...(onlyIds ? { id: { in: onlyIds } } : {}) },
      include: {
        level: true,
        headTeacher: { select: { name: true } },
        enrollments: { where: { status: "ACTIVE" }, select: { student: { select: { sex: true } } } },
        _count: { select: { subjects: true } },
      },
      orderBy: [{ level: { order: "asc" } }, { name: "asc" }],
    }),
    canEdit ? prisma.level.findMany({ where: { schoolId: member.schoolId }, orderBy: { order: "asc" } }) : [],
    canEdit
      ? prisma.user.findMany({
          where: { schoolId: member.schoolId, role: { in: ["TEACHER", "SCHOOL_ADMIN"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : [],
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Classes" description={`Année ${year.name} · ${divisions.length} classe(s)`} />
      {divisions.length === 0 ? (
        <EmptyState>{onlyIds ? "Aucune classe ne vous est attribuée." : "Aucune classe pour cette année."}</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Classe</th>
              <th className={th}>Niveau</th>
              <th className={th}>Effectif</th>
              <th className={th}>G / F</th>
              <th className={th}>Matières</th>
              <th className={th}>Professeur principal</th>
            </tr>
          </thead>
          <tbody>
            {divisions.map((d) => {
              const boys = d.enrollments.filter((e) => e.student.sex === "M").length;
              return (
                <tr key={d.id}>
                  <td className={td}>
                    <Link href={`/gestion/classes/${d.id}`} className="font-semibold text-primary hover:underline">
                      {d.name}
                    </Link>
                    {d.series && <span className="ml-1 text-xs text-muted-foreground">série {d.series}</span>}
                  </td>
                  <td className={td}>{d.level.name}</td>
                  <td className={td}>
                    {d.enrollments.length}
                    {d.capacity ? <span className="text-muted-foreground"> / {d.capacity}</span> : null}
                  </td>
                  <td className={td}>
                    {boys} / {d.enrollments.length - boys}
                  </td>
                  <td className={td}>{d._count.subjects}</td>
                  <td className={td}>{d.headTeacher?.name ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}

      {canEdit && (
        <details className="mt-6 rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold">Nouvelle classe</summary>
          {levels.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Créez d&apos;abord les niveaux dans <Link href="/gestion/structure" className="underline">Année &amp; matières</Link>.
            </p>
          ) : (
            <ActionForm action={saveDivisionAction} submitLabel="Créer la classe" resetOnSuccess className="mt-4">
              <input type="hidden" name="academicYearId" value={year.id} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Nom" htmlFor="d-name" hint="Ex. 2nde C">
                  <Input id="d-name" name="name" required maxLength={30} />
                </Field>
                <Field label="Niveau" htmlFor="d-level">
                  <Select id="d-level" name="levelId" required>
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Série" htmlFor="d-series" hint="A, C, D, TI…">
                  <Input id="d-series" name="series" maxLength={10} />
                </Field>
                <Field label="Capacité" htmlFor="d-cap">
                  <Input id="d-cap" name="capacity" type="number" min={1} max={200} />
                </Field>
                <Field label="Salle" htmlFor="d-room">
                  <Input id="d-room" name="room" maxLength={30} />
                </Field>
                <Field label="Professeur principal" htmlFor="d-head">
                  <Select id="d-head" name="headTeacherId" defaultValue="">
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
          )}
        </details>
      )}
    </div>
  );
}
