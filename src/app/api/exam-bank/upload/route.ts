import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { examUploadSchema } from "@/lib/validators/exam-bank";
import { saveUploadedFile } from "@/lib/storage/supabase";

const ALLOWED_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "TEACHER" && session.user.role !== "SCHOOL_ADMIN") {
      return NextResponse.json(
        { error: "Seul un enseignant ou un admin peut ajouter une épreuve." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Fichier requis." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Format non supporté (PDF, PNG ou JPEG uniquement)." },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: "Fichier trop volumineux (15 Mo max)." }, { status: 400 });
    }

    const parsed = examUploadSchema.safeParse({
      title: formData.get("title"),
      subject: formData.get("subject"),
      level: formData.get("level"),
      year: formData.get("year") || undefined,
      tags: formData.get("tags") || undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const { url } = await saveUploadedFile(file, "exams");

    const tags = parsed.data.tags
      ? parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const exam = await prisma.examArchive.create({
      data: {
        title: parsed.data.title,
        subject: parsed.data.subject,
        level: parsed.data.level,
        year: parsed.data.year,
        tags,
        fileUrl: url,
        uploadedById: session.user.id,
        schoolId: session.user.schoolId,
      },
    });

    return NextResponse.json(exam);
  } catch (error) {
    console.error("[exam-bank:upload]", error);
    return NextResponse.json(
      { error: "Impossible d'ajouter l'épreuve pour le moment." },
      { status: 500 }
    );
  }
}
