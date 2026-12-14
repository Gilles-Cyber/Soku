/**
 * Matricules élèves : PRÉFIXE + 2 chiffres de l'année de rentrée + numéro d'ordre sur 4 chiffres.
 * Exemple : préfixe "LDS", rentrée 2026, 7e élève → "LDS260007".
 * L'unicité par école est garantie en base (@@unique([schoolId, matricule])) ; le numéro
 * d'ordre vient d'un compteur incrémenté atomiquement (voir services/students.ts).
 */
export function sanitizeMatriculePrefix(prefix: string | null | undefined): string {
  return (prefix ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function formatMatricule(prefix: string | null | undefined, yearStart: number, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error("Numéro d'ordre invalide");
  const yy = String(yearStart % 100).padStart(2, "0");
  const n = seq < 10000 ? String(seq).padStart(4, "0") : String(seq);
  return `${sanitizeMatriculePrefix(prefix)}${yy}${n}`;
}

/** Matricule saisi à la main (import CSV) : lettres, chiffres, tirets, 3 à 20 caractères. */
export function isValidMatricule(value: string): boolean {
  return /^[A-Z0-9-]{3,20}$/.test(value);
}
