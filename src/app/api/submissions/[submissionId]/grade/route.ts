import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClassAccess } from "@/lib/classroom";
import { gradeSubmissionSchema } from "@/lib/validators/classroom";
import { onPerfectGrade } from "@/lib/gamification";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const { submissionId } = await params;
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: { assignment: true },
    });
    if (!submission) {
      return NextResponse.json({ error: "Rendu introuvable." }, { status: 404 });
    }

    const access = await getClassAccess(submission.assignment.classRoomId, session.user);
    if (!access?.canManage) {
      return NextResponse.json(
        { error: "Seul l'enseignant de la classe peut noter ce rendu." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = gradeSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const grade = await prisma.grade.upsert({
      where: { submissionId },
      update: {
        score: parsed.data.score,
        feedback: parsed.data.feedback,
        gradedById: session.user.id,
        gradedAt: new Date(),
      },
      create: {
        submissionId,
        score: parsed.data.score,
        feedback: parsed.data.feedback,
        gradedById: session.user.id,
      },
    });

    await prisma.notification.create({
      data: {
        userId: submission.studentId,
        type: "GRADE_POSTED",
        payload: {
          assignmentId: submission.assignmentId,
          assignmentTitle: submission.assignment.title,
          score: grade.score,
          pointsPossible: submission.assignment.pointsPossible,
        },
      },
    });

    let achievementUnlocked = null;
    if (parsed.data.score >= submission.assignment.pointsPossible) {
      achievementUnlocked = await onPerfectGrade(submission.studentId);
    }

    return NextResponse.json({ ...grade, achievementUnlocked });
  } catch (error) {
    console.error("[submissions:grade]", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la note pour le moment." },
      { status: 500 }
    );
  }
}
