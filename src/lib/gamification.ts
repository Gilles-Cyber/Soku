import { prisma } from "@/lib/prisma";

const XP_PER_LEVEL = 100;

export type UnlockedAchievement = { code: string; title: string; description: string; iconKey: string };

export type GamificationResult = {
  xpAwarded: number;
  leveledUp: boolean;
  streakDays: number | null;
  achievementsUnlocked: UnlockedAchievement[];
};

async function awardXp(userId: string, amount: number) {
  const profile = await prisma.studentProfile.findUnique({ where: { userId } });
  if (!profile) return { leveledUp: false };

  const newXp = profile.xp + amount;
  const newLevel = Math.floor(newXp / XP_PER_LEVEL) + 1;

  await prisma.studentProfile.update({
    where: { userId },
    data: { xp: newXp, level: newLevel },
  });

  return { leveledUp: newLevel > profile.level };
}

/** Updates the daily streak counter; returns the streak length after this touch. */
async function touchDailyStreak(userId: string): Promise<number | null> {
  const profile = await prisma.studentProfile.findUnique({ where: { userId } });
  if (!profile) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const last = profile.lastActiveDay ? new Date(profile.lastActiveDay) : null;
  if (last) last.setHours(0, 0, 0, 0);

  if (last && last.getTime() === today.getTime()) {
    return profile.streakDays;
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const streakDays = last && last.getTime() === yesterday.getTime() ? profile.streakDays + 1 : 1;

  await prisma.studentProfile.update({
    where: { userId },
    data: { streakDays, lastActiveDay: today },
  });

  return streakDays;
}

async function unlockAchievement(
  userId: string,
  code: string
): Promise<UnlockedAchievement | null> {
  const achievement = await prisma.achievement.findUnique({ where: { code } });
  if (!achievement) return null;

  const existing = await prisma.userAchievement.findUnique({
    where: { userId_achievementId: { userId, achievementId: achievement.id } },
  });
  if (existing) return null;

  await prisma.userAchievement.create({ data: { userId, achievementId: achievement.id } });
  await awardXp(userId, achievement.xpReward);

  return {
    code: achievement.code,
    title: achievement.title,
    description: achievement.description,
    iconKey: achievement.iconKey,
  };
}

/** Called whenever a student submits an assignment. Awards XP, updates the streak, unlocks badges. */
export async function onAssignmentSubmitted(
  userId: string,
  { late }: { late: boolean }
): Promise<GamificationResult> {
  const achievementsUnlocked: UnlockedAchievement[] = [];

  const baseXp = 20;
  const bonusXp = late ? 0 : 10;
  const { leveledUp } = await awardXp(userId, baseXp + bonusXp);

  const streakDays = await touchDailyStreak(userId);

  const submissionCount = await prisma.submission.count({
    where: { studentId: userId, submittedAt: { not: null } },
  });
  if (submissionCount <= 1) {
    const unlocked = await unlockAchievement(userId, "FIRST_SUBMISSION");
    if (unlocked) achievementsUnlocked.push(unlocked);
  }
  if (streakDays !== null && streakDays >= 3) {
    const unlocked = await unlockAchievement(userId, "STREAK_3");
    if (unlocked) achievementsUnlocked.push(unlocked);
  }
  if (streakDays !== null && streakDays >= 7) {
    const unlocked = await unlockAchievement(userId, "STREAK_7");
    if (unlocked) achievementsUnlocked.push(unlocked);
  }

  return { xpAwarded: baseXp + bonusXp, leveledUp, streakDays, achievementsUnlocked };
}

/** Called when a teacher grades a submission at full marks. */
export async function onPerfectGrade(userId: string): Promise<UnlockedAchievement | null> {
  return unlockAchievement(userId, "TOP_GRADE");
}

/** Called on a student's first-ever AI tutor conversation. */
export async function onFirstAiConversation(userId: string): Promise<UnlockedAchievement | null> {
  return unlockAchievement(userId, "FIRST_AI_CHAT");
}
