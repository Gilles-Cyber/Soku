import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { contactStatusSchema } from "@/lib/validators/tutors";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ contactId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "TUTOR") {
      return NextResponse.json(
        { error: "Seul le répétiteur concerné peut répondre à cette demande." },
        { status: 403 }
      );
    }

    const { contactId } = await params;
    const contact = await prisma.tutorContact.findUnique({
      where: { id: contactId },
      include: { tutor: true },
    });
    if (!contact) {
      return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
    }
    if (contact.tutor.userId !== session.user.id) {
      return NextResponse.json({ error: "Cette demande ne vous concerne pas." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = contactStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides" },
        { status: 400 }
      );
    }

    const updated = await prisma.tutorContact.update({
      where: { id: contactId },
      data: { status: parsed.data.status },
    });

    await prisma.notification.create({
      data: {
        userId: contact.parentId,
        type: "TUTOR_CONTACT_UPDATED",
        payload: { contactId, status: parsed.data.status },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[tutor-contacts:update]", error);
    return NextResponse.json(
      { error: "Impossible de mettre à jour la demande pour le moment." },
      { status: 500 }
    );
  }
}
