import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateDmRoom, isBlocked } from "@/lib/chat";
import { ChatWindow } from "@/components/chat/chat-window";
import { Reveal } from "@/components/motion/reveal";

export default async function DmPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const { userId: otherUserId } = await params;
  if (otherUserId === session.user.id) redirect("/chat/discovery");

  const otherUser = await prisma.user.findUnique({ where: { id: otherUserId } });
  if (!otherUser || otherUser.role !== "STUDENT") notFound();

  if (await isBlocked(session.user.id, otherUserId)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="text-sm text-muted-foreground">
          Cette conversation n&apos;est plus disponible.
        </p>
      </div>
    );
  }

  const room = await getOrCreateDmRoom(session.user.id, otherUserId);

  const messages = await prisma.chatMessage.findMany({
    where: { chatRoomId: room.id },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: { sender: { select: { id: true, name: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-4 font-display text-xl font-bold text-foreground">{otherUser.name}</h1>
        <ChatWindow
          roomId={room.id}
          currentUserId={session.user.id}
          initialMessages={messages.map((m) => ({
            ...m,
            createdAt: m.createdAt.toISOString(),
          }))}
        />
      </Reveal>
    </div>
  );
}
