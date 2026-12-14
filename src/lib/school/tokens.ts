import { randomBytes } from "node:crypto";

/** Jeton non devinable : 32 octets aléatoires encodés en base64url (43 caractères). */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Validation de forme d'un jeton reçu dans une URL (évite toute requête inutile). */
export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** Mot de passe temporaire lisible (sans caractères ambigus), 12 caractères. */
export function generateTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}
