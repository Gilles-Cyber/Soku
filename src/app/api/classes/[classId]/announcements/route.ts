import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClassAccess } from "@/lib/classroom";
import { createAnnouncementSchema } from "@/lib/validators/classroom";

export async function POST(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const { classId } = await params;
    const access = await getClassAccess(classId, session.user);
    if (!access?.canManage) {
      return NextResponse.json(
        { error: "Seul l'enseignant de la classe peut publier une annonce." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const announcement = await prisma.announcement.create({
      data: {
        classRoomId: classId,
        authorId: session.user.id,
        body: parsed.data.body,
      },
    });

    return NextResponse.json(announcement);
  } catch (error) {
    console.error("[announcements:create]", error);
    return NextResponse.json(
      { error: "Impossible de publier l'annonce pour le moment." },
      { status: 500 }
    );
  }
}
