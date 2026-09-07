import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createClassSchema } from "@/lib/validators/classroom";
import { generateUniqueJoinCode } from "@/lib/classroom";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "TEACHER" || !session.user.schoolId) {
      return NextResponse.json(
        { error: "Seul un enseignant rattaché à une école peut créer une classe." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createClassSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const teacherProfile = await prisma.teacherProfile.findUnique({
      where: { userId: session.user.id },
    });
    if (!teacherProfile) {
      return NextResponse.json({ error: "Profil enseignant introuvable." }, { status: 404 });
    }

    const joinCode = await generateUniqueJoinCode();

    const classRoom = await prisma.classRoom.create({
      data: {
        name: parsed.data.name,
        subject: parsed.data.subject,
        joinCode,
        schoolId: session.user.schoolId,
        teacherId: teacherProfile.id,
        chatRoom: {
          create: {
            type: "CLASS",
            members: { create: [{ userId: session.user.id }] },
          },
        },
      },
    });

    return NextResponse.json(classRoom);
  } catch (error) {
    console.error("[classes:create]", error);
    return NextResponse.json(
      { error: "Impossible de créer la classe pour le moment." },
      { status: 500 }
    );
  }
}
