import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { joinClassSchema } from "@/lib/validators/classroom";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Seul un élève peut rejoindre une classe avec un code." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = joinClassSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Code invalide" },
        { status: 400 }
      );
    }

    const classRoom = await prisma.classRoom.findUnique({
      where: { joinCode: parsed.data.joinCode },
    });
    if (!classRoom || classRoom.archived) {
      return NextResponse.json({ error: "Aucune classe avec ce code." }, { status: 404 });
    }

    const enrollment = await prisma.enrollment.upsert({
      where: {
        userId_classRoomId: { userId: session.user.id, classRoomId: classRoom.id },
      },
      update: {},
      create: { userId: session.user.id, classRoomId: classRoom.id },
    });

    const chatRoom = await prisma.chatRoom.findUnique({ where: { classRoomId: classRoom.id } });
    if (chatRoom) {
      await prisma.chatRoomMember.upsert({
        where: { chatRoomId_userId: { chatRoomId: chatRoom.id, userId: session.user.id } },
        update: {},
        create: { chatRoomId: chatRoom.id, userId: session.user.id },
      });
    }

    return NextResponse.json({ classId: classRoom.id, enrollmentId: enrollment.id });
  } catch (error) {
    console.error("[classes:join]", error);
    return NextResponse.json(
      { error: "Impossible de rejoindre la classe pour le moment." },
      { status: 500 }
    );
  }
}
