import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { ChatWindow } from "@/components/chat/chat-window";

export default async function ClassChatPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const { session } = await requireClassAccess(classId);

  const chatRoom = await prisma.chatRoom.findUnique({ where: { classRoomId: classId } });
  if (!chatRoom) {
    return <p className="text-sm text-muted-foreground">Le chat de cette classe n&apos;est pas encore prêt.</p>;
  }

  const messages = await prisma.chatMessage.findMany({
    where: { chatRoomId: chatRoom.id },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: { sender: { select: { id: true, name: true } } },
  });

  return (
    <ChatWindow
      roomId={chatRoom.id}
      currentUserId={session.user.id}
      initialMessages={messages.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
