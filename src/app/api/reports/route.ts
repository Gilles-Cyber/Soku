import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  targetUserId: z.string().optional(),
  targetMessageId: z.string().optional(),
  reason: z.string().min(3).max(500),
});

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides." }, { status: 400 });
    }

    const report = await prisma.report.create({
      data: {
        reporterId: session.user.id,
        targetUserId: parsed.data.targetUserId,
        targetMessageId: parsed.data.targetMessageId,
        reason: parsed.data.reason,
      },
    });

    return NextResponse.json(report);
  } catch (error) {
    console.error("[reports:create]", error);
    return NextResponse.json(
      { error: "Impossible d'envoyer le signalement pour le moment." },
      { status: 500 }
    );
  }
}
