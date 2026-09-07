import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ blockedId: z.string().min(1) });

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
    if (parsed.data.blockedId === session.user.id) {
      return NextResponse.json({ error: "Action impossible." }, { status: 400 });
    }

    await prisma.block.upsert({
      where: {
        blockerId_blockedId: { blockerId: session.user.id, blockedId: parsed.data.blockedId },
      },
      update: {},
      create: { blockerId: session.user.id, blockedId: parsed.data.blockedId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[blocks:create]", error);
    return NextResponse.json(
      { error: "Impossible de bloquer cet utilisateur pour le moment." },
      { status: 500 }
    );
  }
}
