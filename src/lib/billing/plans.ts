import type { SchoolPlan } from "@prisma/client";

/** Offres SaaS de SOKU pour un établissement, selon le nombre d'élèves inscrits. */
export const PLANS: Record<
  SchoolPlan,
  { code: SchoolPlan; name: string; priceXaf: number; maxStudents: number | null; description: string }
> = {
  DECOUVERTE: {
    code: "DECOUVERTE",
    name: "Découverte",
    priceXaf: 0,
    maxStudents: 60,
    description: "Gratuit, jusqu'à 60 élèves inscrits.",
  },
  ETABLISSEMENT: {
    code: "ETABLISSEMENT",
    name: "Établissement",
    priceXaf: 25000,
    maxStudents: 600,
    description: "25 000 FCFA par mois, jusqu'à 600 élèves inscrits.",
  },
  GRAND_ETABLISSEMENT: {
    code: "GRAND_ETABLISSEMENT",
    name: "Grand établissement",
    priceXaf: 60000,
    maxStudents: null,
    description: "60 000 FCFA par mois, élèves illimités.",
  },
};

export const PAID_PLANS = ["ETABLISSEMENT", "GRAND_ETABLISSEMENT"] as const;
export const SUBSCRIPTION_DAYS = 30;

/** Offre réellement applicable : un abonnement payant expiré retombe sur Découverte. */
export function effectivePlan(plan: SchoolPlan, expiresAt: Date | null, now: Date = new Date()): SchoolPlan {
  if (plan === "DECOUVERTE") return plan;
  if (!expiresAt || expiresAt.getTime() <= now.getTime()) return "DECOUVERTE";
  return plan;
}

/** Vérifie la limite d'élèves avant une inscription (côté serveur). */
export function checkEnrollmentLimit(
  plan: SchoolPlan,
  expiresAt: Date | null,
  currentCount: number,
  adding: number,
  now: Date = new Date()
): { ok: true } | { ok: false; limit: number; planName: string } {
  const p = PLANS[effectivePlan(plan, expiresAt, now)];
  if (p.maxStudents === null) return { ok: true };
  if (currentCount + adding <= p.maxStudents) return { ok: true };
  return { ok: false, limit: p.maxStudents, planName: p.name };
}

/** Nouvelle échéance : +30 jours à partir de l'échéance en cours si elle est future, sinon d'aujourd'hui. */
export function extendExpiry(current: Date | null, now: Date = new Date(), days = SUBSCRIPTION_DAYS): Date {
  const base = current && current.getTime() > now.getTime() ? current : now;
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
