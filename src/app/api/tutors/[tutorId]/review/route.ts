import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reviewTutorSchema } from "@/lib/validators/tutors";
import { canParentReviewTutor, recomputeTutorRating } from "@/lib/tutors";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ tutorId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "PARENT") {
      return NextResponse.json(
        { error: "Seul un parent peut laisser un avis." },
        { status: 403 }
      );
    }

    const { tutorId } = await params;
    const allowed = await canParentReviewTutor(session.user.id, tutorId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Vous devez avoir un contact accepté avec ce répétiteur pour laisser un avis." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = reviewTutorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const review = await prisma.tutorReview.create({
      data: {
        tutorId,
        parentId: session.user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      },
    });

    await recomputeTutorRating(tutorId);

    return NextResponse.json(review);
  } catch (error) {
    console.error("[tutors:review]", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre avis pour le moment." },
      { status: 500 }
    );
  }
}
