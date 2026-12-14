import { ValidationError } from "@/lib/school/member";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const SIGNATURES: { type: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { type: "image/jpeg", ext: ".jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    type: "image/png",
    ext: ".png",
    test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    type: "image/webp",
    ext: ".webp",
    test: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

/**
 * Valide une image téléversée (JPEG, PNG ou WebP, ≤ 2 Mo, contenu vérifié par signature)
 * puis l'envoie dans le stockage (Supabase Storage). Renvoie l'URL publique.
 */
export async function uploadImage(file: unknown, subdir: string): Promise<string> {
  if (!(file instanceof File) || file.size === 0) throw new ValidationError("Choisissez une image.");
  if (file.size > MAX_IMAGE_BYTES) throw new ValidationError("Image trop lourde (2 Mo maximum).");
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const sig = SIGNATURES.find((s) => s.test(head));
  if (!sig) throw new ValidationError("Format non accepté : JPEG, PNG ou WebP uniquement.");
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ValidationError("Stockage de fichiers non configuré (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  }
  // Nom de fichier imposé (extension issue de la signature, pas du nom fourni).
  const safe = new File([await file.arrayBuffer()], `image${sig.ext}`, { type: sig.type });
  const { saveUploadedFile } = await import("@/lib/storage/supabase");
  const { url } = await saveUploadedFile(safe, subdir);
  return url;
}
