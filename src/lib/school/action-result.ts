import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AccessError, ValidationError } from "@/lib/school/member";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string };

/** Exécute une action serveur et transforme les erreurs attendues en message affichable. */
export async function handleAction<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AccessError || error instanceof ValidationError) {
      return { ok: false, error: error.message };
    }
    if (error instanceof ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    console.error("[gestion:action]", error);
    return { ok: false, error: "Une erreur est survenue. Réessayez dans un instant." };
  }
}
