import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClassAccess } from "@/lib/classroom";
import { submitAssignmentSchema } from "@/lib/validators/classroom";
import { onAssignmentSubmitted } from "@/lib/gamification";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Seul un élève peut rendre un devoir." },
        { status: 403 }
      );
    }

    const { assignmentId } = await params;
    const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) {
      return NextResponse.json({ error: "Devoir introuvable." }, { status: 404 });
    }

    const access = await getClassAccess(assignment.classRoomId, session.user);
    if (!access?.isEnrolled) {
      return NextResponse.json(
        { error: "Vous n'êtes pas inscrit à cette classe." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = submitAssignmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const now = new Date();
    const submission = await prisma.submission.upsert({
      where: {
        assignmentId_studentId: { assignmentId, studentId: session.user.id },
      },
      update: {
        textContent: parsed.data.textContent,
        submittedAt: now,
        late: assignment.dueAt ? now > assignment.dueAt : false,
      },
      create: {
        assignmentId,
        studentId: session.user.id,
        textContent: parsed.data.textContent,
        submittedAt: now,
        late: assignment.dueAt ? now > assignment.dueAt : false,
      },
    });

    const gamification = await onAssignmentSubmitted(session.user.id, { late: submission.late });

    return NextResponse.json({ ...submission, gamification });
  } catch (error) {
    console.error("[assignments:submit]", error);
    return NextResponse.json(
      { error: "Impossible d'envoyer votre rendu pour le moment." },
      { status: 500 }
    );
  }
}
