import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessChatRoom, postMessage } from "@/lib/chat";
import { z } from "zod";

const postSchema = z.object({ body: z.string().min(1).max(2000) });

export async function GET(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const { roomId } = await params;
  const allowed = await canAccessChatRoom(roomId, session.user);
  if (!allowed) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const url = new URL(req.url);
  const after = url.searchParams.get("after");

  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: session.user.id }, { blockedId: session.user.id }] },
  });
  const hiddenUserIds = new Set(
    blocks.flatMap((b) => [b.blockerId, b.blockedId]).filter((id) => id !== session.user.id)
  );

  const messages = await prisma.chatMessage.findMany({
    where: {
      chatRoomId: roomId,
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: { sender: { select: { id: true, name: true } } },
  });

  const visible = messages.filter((m) => !hiddenUserIds.has(m.senderId));

  return NextResponse.json({ messages: visible });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const { roomId } = await params;
    const allowed = await canAccessChatRoom(roomId, session.user);
    if (!allowed) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Message invalide." }, { status: 400 });
    }

    const message = await postMessage(roomId, session.user.id, parsed.data.body);

    return NextResponse.json({
      ...message,
      sender: { id: session.user.id, name: session.user.name },
    });
  } catch (error) {
    console.error("[chat:post]", error);
    return NextResponse.json(
      { error: "Impossible d'envoyer le message pour le moment." },
      { status: 500 }
    );
  }
}
