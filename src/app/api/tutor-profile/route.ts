import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tutorProfileSchema } from "@/lib/validators/tutors";

export async function PUT(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "TUTOR") {
      return NextResponse.json(
        { error: "Seul un répétiteur peut modifier ce profil." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = tutorProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const profile = await prisma.tutorProfile.update({
      where: { userId: session.user.id },
      data: parsed.data,
    });

    return NextResponse.json(profile);
  } catch (error) {
    console.error("[tutor-profile:update]", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre profil pour le moment." },
      { status: 500 }
    );
  }
}
