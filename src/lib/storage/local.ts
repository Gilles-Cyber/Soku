import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

/**
 * Saves a File to the local public/uploads directory and returns a URL served by Next.js.
 * Dev-friendly placeholder — swap for Cloudflare R2 / S3 before a real deployment
 * (serverless platforms don't offer a writable, persistent filesystem).
 */
export async function saveUploadedFile(file: File, subdir: string) {
  const dir = path.join(UPLOAD_ROOT, subdir);
  await mkdir(dir, { recursive: true });

  const ext = path.extname(file.name);
  const fileName = `${randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, fileName), buffer);

  return {
    url: `/uploads/${subdir}/${fileName}`,
    sizeBytes: buffer.byteLength,
  };
}
