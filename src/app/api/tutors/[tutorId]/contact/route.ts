import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { contactTutorSchema } from "@/lib/validators/tutors";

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
        { error: "Seul un parent peut contacter un répétiteur." },
        { status: 403 }
      );
    }

    const { tutorId } = await params;
    const tutor = await prisma.tutorProfile.findUnique({ where: { id: tutorId } });
    if (!tutor) {
      return NextResponse.json({ error: "Répétiteur introuvable." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = contactTutorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const contact = await prisma.tutorContact.create({
      data: {
        tutorId,
        parentId: session.user.id,
        message: parsed.data.message,
      },
    });

    await prisma.notification.create({
      data: {
        userId: tutor.userId,
        type: "TUTOR_CONTACT",
        payload: { contactId: contact.id, parentName: session.user.name },
      },
    });

    return NextResponse.json(contact);
  } catch (error) {
    console.error("[tutors:contact]", error);
    return NextResponse.json(
      { error: "Impossible d'envoyer votre demande pour le moment." },
      { status: 500 }
    );
  }
}
