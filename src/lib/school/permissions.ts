import type { Role } from "@prisma/client";

/**
 * Matrice des permissions de la gestion d'établissement.
 * Toute page / action / route vérifie l'un de ces groupes via requireSchoolMember(),
 * qui relit le rôle et l'école de l'utilisateur en base (jamais depuis le JWT seul).
 */
export const PERM = {
  /** Années, niveaux, matières, classes, coefficients, paramètres, conseil de classe. */
  STRUCTURE: ["SCHOOL_ADMIN"],
  /** Élèves, inscriptions, transferts, imports, cartes, liens parents. */
  SCOLARITE: ["SCHOOL_ADMIN", "SECRETARY"],
  /** Consultation des listes de classes et fiches (lecture). */
  CLASSES_READ: ["SCHOOL_ADMIN", "SECRETARY", "TEACHER"],
  /** Appel (présences) — l'enseignant est limité à ses classes. */
  ATTENDANCE: ["SCHOOL_ADMIN", "SECRETARY", "TEACHER"],
  /** Justification des absences, tableau des absences. */
  ATTENDANCE_ADMIN: ["SCHOOL_ADMIN", "SECRETARY"],
  DISCIPLINE: ["SCHOOL_ADMIN", "SECRETARY"],
  /** Saisie des notes — l'enseignant est limité aux matières qui lui sont attribuées. */
  MARKS: ["SCHOOL_ADMIN", "TEACHER"],
  /** Bulletins — l'enseignant est limité aux classes dont il est professeur principal. */
  BULLETINS: ["SCHOOL_ADMIN", "SECRETARY", "TEACHER"],
  TIMETABLE_EDIT: ["SCHOOL_ADMIN", "SECRETARY"],
  FINANCE: ["SCHOOL_ADMIN", "ACCOUNTANT"],
  COMMUNICATION: ["SCHOOL_ADMIN", "SECRETARY"],
  STAFF: ["SCHOOL_ADMIN"],
  BILLING: ["SCHOOL_ADMIN"],
  /** Tout le personnel de l'école. */
  STAFF_ANY: ["SCHOOL_ADMIN", "SECRETARY", "ACCOUNTANT", "TEACHER"],
} as const satisfies Record<string, readonly Role[]>;

export type PermissionGroup = keyof typeof PERM;

export function hasPermission(role: Role, group: PermissionGroup): boolean {
  return (PERM[group] as readonly Role[]).includes(role);
}

/** Rôles que la direction peut attribuer en créant un compte du personnel. */
export const STAFF_ROLES = ["TEACHER", "SECRETARY", "ACCOUNTANT", "SCHOOL_ADMIN"] as const;
