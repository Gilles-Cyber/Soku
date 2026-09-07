import { prisma } from "@/lib/prisma";

const DAILY_MESSAGE_CAP = 50;

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Returns true if the user is still under today's AI-tutor message cap. */
export async function checkAndIncrementDailyAiUsage(userId: string) {
  const day = startOfDay(new Date());

  const usage = await prisma.dailyAiUsage.upsert({
    where: { userId_day: { userId, day } },
    update: {},
    create: { userId, day, messageCount: 0 },
  });

  if (usage.messageCount >= DAILY_MESSAGE_CAP) {
    return { allowed: false, remaining: 0 };
  }

  const updated = await prisma.dailyAiUsage.update({
    where: { userId_day: { userId, day } },
    data: { messageCount: { increment: 1 } },
  });

  return { allowed: true, remaining: DAILY_MESSAGE_CAP - updated.messageCount };
}

export { DAILY_MESSAGE_CAP };
