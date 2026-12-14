"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { formObject, idArg } from "@/lib/school/form";
import { AccessError, ValidationError } from "@/lib/school/member";
import { announcementSchema, changePasswordSchema, staffSchema } from "@/lib/validators/school";
import {
  createAnnouncement,
  createStaffAccount,
  deleteAnnouncement,
  resetStaffPassword,
} from "@/lib/school/services/structure";

/** Crée un compte du personnel. Le mot de passe temporaire n'est renvoyé qu'une fois (jamais stocké en clair). */
export async function createStaffAction(
  _prev: unknown,
  formData: FormData
): Promise<ActionResult<{ email: string; temporaryPassword: string }>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STAFF);
    const { user, temporaryPassword } = await createStaffAccount(member, staffSchema.parse(formObject(formData)));
    revalidatePath("/gestion/personnel");
    return { ok: true, data: { email: user.email, temporaryPassword }, message: "Compte créé." };
  });
}

export async function resetStaffPasswordAction(
  userId: string
): Promise<ActionResult<{ temporaryPassword: string; name: string }>> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.STAFF);
    const res = await resetStaffPassword(member, idArg(userId));
    return { ok: true, data: res };
  });
}

export async function createAnnouncementAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.COMMUNICATION);
    await createAnnouncement(member, announcementSchema.parse(formObject(formData)));
    revalidatePath("/gestion/communication");
    return { ok: true, message: "Annonce publiée dans le portail parents." };
  });
}

export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.COMMUNICATION);
    await deleteAnnouncement(member, idArg(id));
    revalidatePath("/gestion/communication");
    return { ok: true, message: "Annonce supprimée." };
  });
}

/** Changement de mot de passe (tout utilisateur connecté). */
export async function changePasswordAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new AccessError("Non authentifié.", 401);
    const input = changePasswordSchema.parse(formObject(formData));
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user?.passwordHash || !(await bcrypt.compare(input.current, user.passwordHash))) {
      throw new ValidationError("Mot de passe actuel incorrect.");
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(input.next, 12), mustChangePassword: false },
    });
    return { ok: true, message: "Mot de passe modifié." };
  });
}
