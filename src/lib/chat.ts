import { prisma } from "@/lib/prisma";
import { moderateMessage } from "@/lib/moderation/wordFilter";

export async function isBlocked(userAId: string, userBId: string) {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userAId, blockedId: userBId },
        { blockerId: userBId, blockedId: userAId },
      ],
    },
  });
  return Boolean(block);
}

export async function getOrCreateDmRoom(userAId: string, userBId: string) {
  if (userAId === userBId) throw new Error("Impossible de démarrer une conversation avec soi-même.");

  if (await isBlocked(userAId, userBId)) {
    throw new Error("blocked");
  }

  const existing = await prisma.chatRoom.findFirst({
    where: {
      type: "DM",
      AND: [
        { members: { some: { userId: userAId } } },
        { members: { some: { userId: userBId } } },
      ],
    },
  });
  if (existing) return existing;

  return prisma.chatRoom.create({
    data: {
      type: "DM",
      members: {
        create: [{ userId: userAId }, { userId: userBId }],
      },
    },
  });
}

export async function canAccessChatRoom(
  roomId: string,
  user: { id: string; role: string }
) {
  const room = await prisma.chatRoom.findUnique({
    where: { id: roomId },
    select: { type: true, members: { select: { userId: true } } },
  });
  if (!room) return false;

  if (room.type === "DISCOVERY") {
    return user.role === "STUDENT";
  }

  return room.members.some((m) => m.userId === user.id);
}

export async function postMessage(roomId: string, senderId: string, body: string) {
  const { body: moderatedBody, flagged } = moderateMessage(body);

  const message = await prisma.chatMessage.create({
    data: { chatRoomId: roomId, senderId, body: moderatedBody, flagged },
  });

  return message;
}
