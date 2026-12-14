import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import path from "node:path";

const BUCKET = "soku-uploads";

const makeAdminClient = (url: string, key: string) => createClient(url, key, { auth: { persistSession: false } });

let supabaseAdmin: ReturnType<typeof makeAdminClient> | undefined;

/**
 * Server-only client using the service_role key — bypasses Row Level Security,
 * so this must never be imported into client components or exposed to the browser.
 * Created on first use, not at import: `next build` loads this module to collect
 * route config, and must not need the storage secrets to do so.
 */
function getSupabaseAdmin() {
  if (supabaseAdmin) return supabaseAdmin;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Stockage non configuré : SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY manquants.");
  supabaseAdmin = makeAdminClient(url, key);
  return supabaseAdmin;
}

/**
 * Uploads a File to the "soku-uploads" Supabase Storage bucket (public read) and
 * returns its public URL. Replaces local-disk storage, which doesn't survive on
 * serverless platforms like Vercel (no writable, persistent filesystem).
 */
export async function saveUploadedFile(file: File, subdir: string) {
  const ext = path.extname(file.name);
  const fileName = `${subdir}/${randomUUID()}${ext}`;

  // Upload a Blob, not a raw Node Buffer — Buffers intermittently fail against
  // Supabase Storage under Node's native fetch (undici), especially for larger
  // files, surfacing only as a generic "fetch failed" with no useful detail.
  const arrayBuffer = await file.arrayBuffer();
  const blob = new Blob([arrayBuffer], { type: file.type });

  const supabaseAdmin = getSupabaseAdmin();
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(fileName, blob, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(fileName);

  return {
    url: data.publicUrl,
    sizeBytes: arrayBuffer.byteLength,
  };
}
