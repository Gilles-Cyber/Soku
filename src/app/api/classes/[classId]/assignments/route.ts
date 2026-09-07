import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClassAccess } from "@/lib/classroom";
import { createAssignmentSchema } from "@/lib/validators/classroom";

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
        { error: "Seul l'enseignant de la classe peut créer un devoir." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createAssignmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const assignment = await prisma.assignment.create({
      data: {
        classRoomId: classId,
        title: parsed.data.title,
        instructions: parsed.data.instructions,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        pointsPossible: parsed.data.pointsPossible,
      },
    });

    if (assignment.dueAt) {
      await prisma.calendarEvent.create({
        data: {
          classRoomId: classId,
          title: `Échéance : ${assignment.title}`,
          startAt: assignment.dueAt,
          sourceType: "ASSIGNMENT_DUE",
          sourceId: assignment.id,
        },
      });
    }

    return NextResponse.json(assignment);
  } catch (error) {
    console.error("[assignments:create]", error);
    return NextResponse.json(
      { error: "Impossible de créer le devoir pour le moment." },
      { status: 500 }
    );
  }
}
