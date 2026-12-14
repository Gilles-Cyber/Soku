import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type SchoolMember = {
  id: string;
  name: string;
  email: string;
  role: Role;
  schoolId: string;
};

export class AccessError extends Error {
  constructor(
    message = "Accès refusé.",
    public status: 401 | 403 | 404 = 403
  ) {
    super(message);
    this.name = "AccessError";
  }
}

/** Erreur métier dont le message peut être affiché tel quel à l'utilisateur. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/**
 * Relit l'utilisateur en base et vérifie son rôle et son rattachement à une école.
 * C'est la seule source de vérité pour l'autorisation (un JWT peut être périmé :
 * rôle changé, compte détaché de l'école…).
 */
export async function loadSchoolMember(
  userId: string | null | undefined,
  allowed: readonly Role[]
): Promise<SchoolMember | null> {
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, schoolId: true },
  });
  if (!user || !user.schoolId || !allowed.includes(user.role)) return null;
  return { ...user, schoolId: user.schoolId };
}
