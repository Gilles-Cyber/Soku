/** Emploi du temps — fonctions pures (créneaux, détection des conflits d'enseignant). */

export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"] as const;

export function dayLabel(dayOfWeek: number): string {
  return DAYS[dayOfWeek - 1] ?? `Jour ${dayOfWeek}`;
}

/** "07:30" → 450 ; null si invalide. */
export function parseTime(value: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export type SlotLike = {
  id: string;
  teacherId: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export function overlaps(a: SlotLike, b: SlotLike): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  const as = parseTime(a.startTime), ae = parseTime(a.endTime);
  const bs = parseTime(b.startTime), be = parseTime(b.endTime);
  if (as === null || ae === null || bs === null || be === null) return false;
  return as < be && bs < ae;
}

/** Créneaux existants qui entrent en conflit (même enseignant, même jour, horaires qui se chevauchent). */
export function findTeacherConflicts<T extends SlotLike>(candidate: SlotLike, existing: T[]): T[] {
  if (!candidate.teacherId) return [];
  return existing.filter(
    (s) => s.id !== candidate.id && s.teacherId === candidate.teacherId && overlaps(candidate, s)
  );
}
