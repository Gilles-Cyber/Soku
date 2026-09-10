import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ examId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const { examId } = await params;
  try {
    const exam = await prisma.examArchive.update({
      where: { id: examId },
      data: { downloadCount: { increment: 1 } },
    });
    return NextResponse.redirect(exam.fileUrl);
  } catch (error) {
    console.error("[exam-bank:download]", error);
    return NextResponse.json({ error: "Épreuve introuvable." }, { status: 404 });
  }
}
