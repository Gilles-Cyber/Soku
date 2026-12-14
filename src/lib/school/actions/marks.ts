"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { saveMarksSchema } from "@/lib/validators/school";
import { saveMarks } from "@/lib/school/services/marks";

/** Sauvegarde automatique de la grille de notes (appelée par le client). */
export async function saveMarksAction(input: unknown): Promise<ActionResult<{ saved: number }>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.MARKS);
    const parsed = saveMarksSchema.parse(input);
    const res = await saveMarks(member, parsed);
    revalidatePath(`/gestion/notes/${parsed.divisionSubjectId}`);
    return { ok: true, data: res };
  });
}
