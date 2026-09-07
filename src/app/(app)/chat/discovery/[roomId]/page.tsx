import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChatWindow } from "@/components/chat/chat-window";
import { Reveal } from "@/components/motion/reveal";

export default async function DiscoveryRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const { roomId } = await params;
  const room = await prisma.chatRoom.findUnique({ where: { id: roomId } });
  if (!room || room.type !== "DISCOVERY") notFound();

  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: session.user.id }, { blockedId: session.user.id }] },
  });
  const hiddenUserIds = new Set(
    blocks.flatMap((b) => [b.blockerId, b.blockedId]).filter((id) => id !== session.user.id)
  );

  const messages = await prisma.chatMessage.findMany({
    where: { chatRoomId: roomId },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: { sender: { select: { id: true, name: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-4 font-display text-xl font-bold text-foreground">{room.topic}</h1>
        <ChatWindow
          roomId={room.id}
          currentUserId={session.user.id}
          allowDm
          initialMessages={messages
            .filter((m) => !hiddenUserIds.has(m.senderId))
            .map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
        />
      </Reveal>
    </div>
  );
}
