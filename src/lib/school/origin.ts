import { headers } from "next/headers";

/**
 * Origine publique de l'application (liens parents, QR des cartes, URL de retour de paiement).
 * APP_URL / AUTH_URL / NEXTAUTH_URL d'abord : ne pas dépendre de l'en-tête Host en production.
 */
export async function appOrigin(): Promise<string> {
  const fromEnv = process.env.APP_URL || process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (fromEnv) return new URL(fromEnv).origin;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
