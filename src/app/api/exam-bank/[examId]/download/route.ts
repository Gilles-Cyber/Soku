import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ examId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const { examId } = await params;
  const exam = await prisma.examArchive.update({
    where: { id: examId },
    data: { downloadCount: { increment: 1 } },
  });

  return NextResponse.redirect(new URL(exam.fileUrl, req.url));
}
