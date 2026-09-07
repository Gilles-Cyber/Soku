import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateSchoolSchema } from "@/lib/validators/admin";

export async function PUT(req: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "SCHOOL_ADMIN" || !session.user.schoolId) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const school = await prisma.school.update({
      where: { id: session.user.schoolId },
      data: parsed.data,
    });

    return NextResponse.json(school);
  } catch (error) {
    console.error("[admin:school:update]", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer pour le moment." },
      { status: 500 }
    );
  }
}
