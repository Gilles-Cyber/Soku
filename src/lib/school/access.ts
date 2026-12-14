import type { Role } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AccessError, loadSchoolMember, type SchoolMember } from "@/lib/school/member";

export { AccessError, type SchoolMember };

/**
 * Pour les actions serveur et routes API : relit l'utilisateur en base,
 * vérifie le rôle et renvoie son école. Lève AccessError sinon.
 */
export async function requireSchoolMember(allowed: readonly Role[]): Promise<SchoolMember> {
  const session = await auth();
  if (!session?.user?.id) throw new AccessError("Non authentifié.", 401);
  const member = await loadSchoolMember(session.user.id, allowed);
  if (!member) throw new AccessError();
  return member;
}

/** Pour les pages : redirige vers /login ou /dashboard au lieu de lever une erreur. */
export async function requireSchoolPage(allowed: readonly Role[]): Promise<SchoolMember> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const member = await loadSchoolMember(session.user.id, allowed);
  if (!member) redirect("/dashboard?acces=refuse");
  return member;
}

/** Pour les pages : transforme un refus d'accès d'un service en 404 / redirection. */
export async function guardPage<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (e) {
    if (e instanceof AccessError) {
      if (e.status === 404) notFound();
      if (e.status === 401) redirect("/login");
      redirect("/dashboard?acces=refuse");
    }
    throw e;
  }
}
