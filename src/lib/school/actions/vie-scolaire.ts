"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { formObject, idArg } from "@/lib/school/form";
import { disciplineSchema, justifySchema, rollCallSchema, timetableSlotSchema } from "@/lib/validators/school";
import {
  addTimetableSlot,
  createDisciplineRecord,
  deleteDisciplineRecord,
  deleteTimetableSlot,
  justifyAbsence,
  saveRollCall,
} from "@/lib/school/services/vie-scolaire";

export async function saveRollCallAction(input: unknown): Promise<ActionResult<{ absent: number }>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.ATTENDANCE);
    const parsed = rollCallSchema.parse(input);
    const res = await saveRollCall(member, parsed);
    revalidatePath("/gestion/presences");
    return { ok: true, data: res, message: `Appel enregistré (${res.absent} absent(s)/retard(s)).` };
  });
}

export async function justifyAbsenceAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.ATTENDANCE_ADMIN);
    const input = justifySchema.parse(formObject(formData));
    await justifyAbsence(member, input.recordId, input.justification);
    revalidatePath("/gestion/presences/justifications");
    return { ok: true, message: "Absence justifiée." };
  });
}

export async function createDisciplineAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.DISCIPLINE);
    await createDisciplineRecord(member, disciplineSchema.parse(formObject(formData)));
    revalidatePath("/gestion/discipline");
    return { ok: true, message: "Sanction enregistrée." };
  });
}

export async function deleteDisciplineAction(id: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.DISCIPLINE);
    await deleteDisciplineRecord(member, idArg(id));
    revalidatePath("/gestion/discipline");
    return { ok: true, message: "Sanction supprimée." };
  });
}

export async function addSlotAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.TIMETABLE_EDIT);
    const input = timetableSlotSchema.parse(formObject(formData));
    await addTimetableSlot(member, input);
    revalidatePath(`/gestion/emploi-du-temps/${input.divisionId}`);
    return { ok: true, message: "Créneau ajouté." };
  });
}

export async function deleteSlotAction(slotId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.TIMETABLE_EDIT);
    await deleteTimetableSlot(member, idArg(slotId));
    revalidatePath("/gestion/emploi-du-temps");
    return { ok: true, message: "Créneau supprimé." };
  });
}
