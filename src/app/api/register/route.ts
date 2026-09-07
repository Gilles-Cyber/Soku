import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validators/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const { name, email, password, role, schoolName } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec cet email." },
        { status: 409 }
      );
    }

    if (role === "SCHOOL_ADMIN" && !schoolName) {
      return NextResponse.json(
        { error: "Le nom de l'école est requis." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const school =
        role === "SCHOOL_ADMIN"
          ? await tx.school.create({ data: { name: schoolName! } })
          : null;

      const created = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role,
          schoolId: school?.id,
        },
      });

      switch (role) {
        case "TEACHER":
          await tx.teacherProfile.create({ data: { userId: created.id, subjects: [] } });
          break;
        case "STUDENT":
          await tx.studentProfile.create({
            data: { userId: created.id, gradeLevel: "Non précisé" },
          });
          break;
        case "PARENT":
          await tx.parentProfile.create({ data: { userId: created.id } });
          break;
        case "TUTOR":
          await tx.tutorProfile.create({
            data: { userId: created.id, bio: "", subjects: [], levels: [], hourlyRate: 0 },
          });
          break;
      }

      return created;
    });

    return NextResponse.json({ id: user.id, email: user.email });
  } catch (error) {
    console.error("[register]", error);
    return NextResponse.json(
      { error: "Impossible de créer le compte pour le moment. Réessayez dans un instant." },
      { status: 500 }
    );
  }
}
