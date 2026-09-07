import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateDmRoom } from "@/lib/chat";
import { z } from "zod";

const schema = z.object({ userId: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (session.user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "La messagerie privée est réservée aux élèves entre eux." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides." }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
    if (!target || target.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Vous ne pouvez envoyer un message privé qu'à un autre élève." },
        { status: 403 }
      );
    }

    const room = await getOrCreateDmRoom(session.user.id, parsed.data.userId);
    return NextResponse.json({ roomId: room.id });
  } catch (error) {
    if (error instanceof Error && error.message === "blocked") {
      return NextResponse.json(
        { error: "Impossible de démarrer cette conversation." },
        { status: 403 }
      );
    }
    console.error("[chat:dm]", error);
    return NextResponse.json(
      { error: "Impossible de démarrer la conversation pour le moment." },
      { status: 500 }
    );
  }
}
