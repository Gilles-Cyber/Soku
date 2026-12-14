import { z } from "zod";

/** Lecture d'un FormData en objet simple (chaînes), pour validation zod. */
export function formObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/** Case à cocher HTML : présente = "on". */
export function checkbox(formData: FormData, name: string): boolean {
  const v = formData.get(name);
  return v === "on" || v === "true" || v === "1";
}

export function str(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v : "";
}


const idSchema = z.string().min(1).max(64);
/** Valide un identifiant reçu en argument d'action serveur (entrée non fiable). */
export function idArg(value: unknown): string {
  return idSchema.parse(value);
}
