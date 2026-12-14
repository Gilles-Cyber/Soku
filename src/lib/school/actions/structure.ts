"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { checkbox, formObject, idArg, str } from "@/lib/school/form";
import {
  academicYearSchema,
  appreciationScaleSchema,
  councilSchema,
  divisionSchema,
  divisionSubjectSchema,
  levelSchema,
  schoolSettingsSchema,
  sequenceUpdateSchema,
  subjectSchema,
} from "@/lib/validators/school";
import {
  activateAcademicYear,
  copyDivisionSubjects,
  createAcademicYear,
  deleteLevel,
  ensureDefaultLevels,
  removeDivisionSubject,
  saveCouncilDecisions,
  setSequenceLock,
  updateSchoolSettings,
  updateSequence,
  upsertDivision,
  upsertDivisionSubject,
  upsertLevel,
  upsertSubject,
} from "@/lib/school/services/structure";
import { requireActiveYear } from "@/lib/school/services/common";
import { uploadImage } from "@/lib/school/upload";
import { prisma } from "@/lib/prisma";

const ok = (message: string): ActionResult => ({ ok: true, message });

export async function createAcademicYearAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const input = academicYearSchema.parse({ ...formObject(formData), makeActive: checkbox(formData, "makeActive") });
    await createAcademicYear(member, input);
    revalidatePath("/gestion/structure");
    return ok("Année scolaire créée avec ses 3 trimestres et 6 séquences.");
  });
}

export async function activateYearAction(yearId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    await activateAcademicYear(member, idArg(yearId));
    revalidatePath("/gestion", "layout");
    return ok("Année activée.");
  });
}

export async function toggleSequenceLockAction(sequenceId: string, locked: boolean): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    await setSequenceLock(member, idArg(sequenceId), locked === true);
    revalidatePath("/gestion/structure");
    return ok(locked ? "Séquence verrouillée." : "Séquence déverrouillée.");
  });
}

export async function updateSequenceAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    await updateSequence(member, sequenceUpdateSchema.parse(formObject(formData)));
    revalidatePath("/gestion/structure");
    return ok("Séquence mise à jour.");
  });
}

export async function seedDefaultLevelsAction(): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const n = await ensureDefaultLevels(member);
    revalidatePath("/gestion/structure");
    return ok(n > 0 ? `${n} niveau(x) ajouté(s).` : "Les niveaux par défaut existent déjà.");
  });
}

export async function saveLevelAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const levelId = str(formData, "levelId") || null;
    await upsertLevel(member, levelId, levelSchema.parse(formObject(formData)));
    revalidatePath("/gestion/structure");
    return ok("Niveau enregistré.");
  });
}

export async function deleteLevelAction(levelId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    await deleteLevel(member, idArg(levelId));
    revalidatePath("/gestion/structure");
    return ok("Niveau supprimé.");
  });
}

export async function saveSubjectAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const subjectId = str(formData, "subjectId") || null;
    await upsertSubject(member, subjectId, subjectSchema.parse(formObject(formData)));
    revalidatePath("/gestion/structure");
    return ok("Matière enregistrée.");
  });
}

export async function saveDivisionAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const divisionId = str(formData, "divisionId") || null;
    const yearId = str(formData, "academicYearId") || (await requireActiveYear(member.schoolId)).id;
    await upsertDivision(member, divisionId, yearId, divisionSchema.parse(formObject(formData)));
    revalidatePath("/gestion/classes");
    return ok(divisionId ? "Classe mise à jour." : "Classe créée.");
  });
}

export async function saveDivisionSubjectAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const input = divisionSubjectSchema.parse(formObject(formData));
    await upsertDivisionSubject(member, input);
    revalidatePath(`/gestion/classes/${input.divisionId}`);
    return ok("Matière de la classe enregistrée.");
  });
}

export async function removeDivisionSubjectAction(divisionSubjectId: string, divisionId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    await removeDivisionSubject(member, idArg(divisionSubjectId));
    revalidatePath(`/gestion/classes/${idArg(divisionId)}`);
    return ok("Matière retirée.");
  });
}

export async function copyDivisionSubjectsAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const to = str(formData, "toDivisionId");
    await copyDivisionSubjects(member, idArg(str(formData, "fromDivisionId")), idArg(to));
    revalidatePath(`/gestion/classes/${to}`);
    return ok("Matières copiées.");
  });
}

export async function saveSchoolSettingsAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const scale = appreciationScaleSchema.parse(
      formData
        .getAll("scaleMin")
        .map((min, i) => ({ min: String(min), label: String(formData.getAll("scaleLabel")[i] ?? "") }))
        .filter((t) => t.label.trim() !== "")
    );
    const input = schoolSettingsSchema.parse({ ...formObject(formData), appreciationScale: scale });
    await updateSchoolSettings(member, input);
    revalidatePath("/admin/school");
    return ok("Paramètres enregistrés.");
  });
}

export async function saveCouncilAction(input: unknown): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const parsed = councilSchema.parse(input);
    await saveCouncilDecisions(member, parsed);
    revalidatePath(`/gestion/bulletins`);
    return ok("Décisions du conseil enregistrées.");
  });
}

/** Logo de l'établissement (en-tête des bulletins, reçus, cartes). */
export async function uploadSchoolLogoAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STRUCTURE);
    const url = await uploadImage(formData.get("logo"), `logos/${member.schoolId}`);
    await prisma.school.update({ where: { id: member.schoolId }, data: { logoUrl: url } });
    revalidatePath("/gestion/parametres");
    return ok("Logo enregistré.");
  });
}
