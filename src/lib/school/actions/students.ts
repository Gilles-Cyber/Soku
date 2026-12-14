"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { checkbox, formObject, idArg, str } from "@/lib/school/form";
import {
  createStudentSchema,
  enrollSchema,
  guardianSchema,
  linkParentSchema,
  reenrollSchema,
  studentSchema,
} from "@/lib/validators/school";
import {
  addGuardian,
  bulkReenroll,
  createStudent,
  enrollOrTransfer,
  linkGuardianToParent,
  linkStudentAccount,
  regenerateParentToken,
  removeGuardian,
  setStudentPhoto,
  updateStudent,
  withdrawEnrollment,
} from "@/lib/school/services/students";
import { importStudentsCsv, type ImportReport } from "@/lib/school/services/import";
import { ValidationError } from "@/lib/school/member";
import { uploadImage } from "@/lib/school/upload";

export async function createStudentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  let createdId: string | null = null;
  const result = await handleAction<undefined>(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const raw = formObject(formData);
    const hasGuardian = (raw.guardianName ?? "").trim() !== "";
    const input = createStudentSchema.parse({
      ...raw,
      repeating: checkbox(formData, "repeating"),
      guardian: hasGuardian
        ? {
            name: raw.guardianName,
            relation: raw.guardianRelation,
            phone: raw.guardianPhone,
            whatsapp: raw.guardianWhatsapp,
            email: raw.guardianEmail,
          }
        : undefined,
    });
    const student = await createStudent(member, input);
    createdId = student.id;
    revalidatePath("/gestion/eleves");
    return { ok: true };
  });
  if (result.ok && createdId) redirect(`/gestion/eleves/${createdId}?cree=1`);
  return result;
}

export async function updateStudentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const studentId = idArg(str(formData, "studentId"));
    await updateStudent(member, studentId, studentSchema.parse(formObject(formData)));
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Fiche enregistrée." };
  });
}

export async function enrollAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const input = enrollSchema.parse({ ...formObject(formData), repeating: checkbox(formData, "repeating") });
    const res = await enrollOrTransfer(member, input);
    revalidatePath(`/gestion/eleves/${input.studentId}`);
    revalidatePath("/gestion/classes");
    return { ok: true, message: res.transferred ? "Élève transféré." : "Inscription enregistrée." };
  });
}

export async function withdrawAction(studentId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    await withdrawEnrollment(member, idArg(studentId));
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Élève retiré de sa classe pour l'année." };
  });
}

export async function addGuardianAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const studentId = idArg(str(formData, "studentId"));
    await addGuardian(member, studentId, guardianSchema.parse(formObject(formData)));
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Contact ajouté." };
  });
}

export async function removeGuardianAction(guardianId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    await removeGuardian(member, idArg(guardianId));
    revalidatePath("/gestion/eleves");
    return { ok: true, message: "Contact supprimé." };
  });
}

export async function linkParentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const input = linkParentSchema.parse(formObject(formData));
    await linkGuardianToParent(member, input.guardianId, input.email);
    revalidatePath("/gestion/eleves");
    return { ok: true, message: "Compte parent lié." };
  });
}

export async function linkStudentAccountAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const studentId = idArg(str(formData, "studentId"));
    const email = str(formData, "email").trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("Email invalide.");
    await linkStudentAccount(member, studentId, email || null);
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: email ? "Compte élève lié." : "Lien supprimé." };
  });
}

export async function regenerateParentTokenAction(studentId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    await regenerateParentToken(member, idArg(studentId));
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Nouveau lien généré : l'ancien ne fonctionne plus." };
  });
}

export async function reenrollAction(input: unknown): Promise<ActionResult<{ created: number; skipped: number }>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const parsed = reenrollSchema.parse(input);
    const res = await bulkReenroll(member, parsed.targetYearId, parsed.items);
    revalidatePath("/gestion/eleves");
    return {
      ok: true,
      data: res,
      message: `${res.created} élève(s) réinscrit(s)${res.skipped ? `, ${res.skipped} déjà inscrit(s)` : ""}.`,
    };
  });
}

const MAX_CSV_BYTES = 1024 * 1024;

export async function importCsvAction(_prev: unknown, formData: FormData): Promise<ActionResult<ImportReport>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new ValidationError("Choisissez un fichier CSV.");
    if (file.size > MAX_CSV_BYTES) throw new ValidationError("Fichier trop volumineux (1 Mo maximum).");
    if (!/\.(csv|txt)$/i.test(file.name)) throw new ValidationError("Format attendu : .csv");
    const text = await file.text();
    const dryRun = str(formData, "mode") !== "import";
    const report = await importStudentsCsv(member, text, dryRun);
    if (!dryRun) revalidatePath("/gestion/eleves");
    return {
      ok: true,
      data: report,
      message: dryRun
        ? `${report.valid} ligne(s) valide(s), ${report.issues.length} problème(s).`
        : `${report.created} élève(s) créé(s), ${report.enrolled} inscrit(s).`,
    };
  });
}

/** Photo d'identité : image JPEG/PNG/WebP de 2 Mo maximum (vérifiée côté serveur). */
export async function uploadStudentPhotoAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    const studentId = idArg(str(formData, "studentId"));
    const url = await uploadImage(formData.get("photo"), `eleves/${member.schoolId}`);
    await setStudentPhoto(member, studentId, url);
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Photo enregistrée." };
  });
}

export async function removeStudentPhotoAction(studentId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.SCOLARITE);
    await setStudentPhoto(member, idArg(studentId), null);
    revalidatePath(`/gestion/eleves/${studentId}`);
    return { ok: true, message: "Photo retirée." };
  });
}
