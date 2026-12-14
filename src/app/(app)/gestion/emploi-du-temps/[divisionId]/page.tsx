import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM, hasPermission } from "@/lib/school/permissions";
import { DAYS } from "@/lib/school/timetable";
import { getDivisionForMember } from "@/lib/school/services/common";
import { divisionTimetable } from "@/lib/school/services/vie-scolaire";
import { addSlotAction, deleteSlotAction } from "@/lib/school/actions/vie-scolaire";
import { TimetableGrid } from "@/components/gestion/timetable-grid";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { Field, LinkButton, PageHeader } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Emploi du temps" };

export default async function DivisionTimetablePage({ params }: PageProps<"/gestion/emploi-du-temps/[divisionId]">) {
  const { divisionId } = await params;
  const member = await requireSchoolPage(PERM.CLASSES_READ);
  const division = await guardPage(getDivisionForMember(member, divisionId, "read"));
  const canEdit = hasPermission(member.role, "TIMETABLE_EDIT");
  const [slots, subjects] = await Promise.all([
    divisionTimetable(member.schoolId, division.id),
    canEdit
      ? prisma.divisionSubject.findMany({
          where: { divisionId: division.id },
          include: { subject: true, teacher: { select: { name: true } } },
          orderBy: { subject: { order: "asc" } },
        })
      : [],
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={`Emploi du temps — ${division.name}`}
        description={canEdit ? "Un enseignant ne peut pas avoir deux cours au même moment : les conflits sont refusés." : undefined}
        actions={<LinkButton href={`/imprimer/emploi-du-temps/${division.id}`}>Version imprimable</LinkButton>}
      />
      <TimetableGrid
        slots={slots.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          title: s.divisionSubject?.subject.name ?? s.label ?? "",
          subtitle: [s.teacher?.name, s.room].filter(Boolean).join(" · "),
          action: canEdit ? (
            <ActionButton action={deleteSlotAction.bind(null, s.id)} variant="link" size="sm" className="h-auto p-0 text-xs" confirm="Supprimer ce cours ?">
              Retirer
            </ActionButton>
          ) : undefined,
        }))}
      />
      {canEdit && (
        <div className="mt-6 rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold">Ajouter un cours</h2>
          <ActionForm action={addSlotAction} submitLabel="Ajouter le cours">
            <input type="hidden" name="divisionId" value={division.id} />
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Field label="Jour" htmlFor="dayOfWeek">
                <Select id="dayOfWeek" name="dayOfWeek" required>
                  {DAYS.map((d, i) => (
                    <option key={d} value={i + 1}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Début" htmlFor="startTime">
                <Input id="startTime" name="startTime" type="time" required defaultValue="07:30" />
              </Field>
              <Field label="Fin" htmlFor="endTime">
                <Input id="endTime" name="endTime" type="time" required defaultValue="08:25" />
              </Field>
              <Field label="Matière" htmlFor="divisionSubjectId" className="lg:col-span-2">
                <Select id="divisionSubjectId" name="divisionSubjectId" defaultValue="">
                  <option value="">— Autre (libellé) —</option>
                  {subjects.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.subject.name}
                      {ds.teacher ? ` — ${ds.teacher.name}` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Salle" htmlFor="room">
                <Input id="room" name="room" defaultValue={division.room ?? ""} maxLength={30} />
              </Field>
              <Field label="Libellé (si pas de matière)" htmlFor="label" className="sm:col-span-2" hint="Ex. Étude, Sport collectif">
                <Input id="label" name="label" maxLength={40} />
              </Field>
            </div>
          </ActionForm>
        </div>
      )}
    </div>
  );
}
