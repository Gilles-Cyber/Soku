import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { AchievementIcon } from "@/components/gamification/achievement-icon";
import { Flame, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default async function AchievementsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const [profile, allAchievements, unlocked] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { userId: session.user.id } }),
    prisma.achievement.findMany({ orderBy: { xpReward: "asc" } }),
    prisma.userAchievement.findMany({ where: { userId: session.user.id } }),
  ]);

  const unlockedIds = new Set(unlocked.map((u) => u.achievementId));
  const xpIntoLevel = profile ? profile.xp % 100 : 0;

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <div className="mb-6 rounded-2xl bg-gradient-soku p-6 text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-white/80">Niveau {profile?.level ?? 1}</p>
              <p className="font-display text-2xl font-bold">{profile?.xp ?? 0} XP</p>
            </div>
            {profile && profile.streakDays > 0 && (
              <div className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2">
                <Flame className="h-5 w-5" />
                <span className="font-semibold">{profile.streakDays} jours de suite</span>
              </div>
            )}
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-white transition-all"
              style={{ width: `${xpIntoLevel}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-white/70">{xpIntoLevel}/100 XP avant le niveau suivant</p>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Sparkles className="h-4 w-4" />
          Succès
        </h2>
      </Reveal>

      <Stagger className="grid gap-3 sm:grid-cols-2">
        {allAchievements.map((a) => {
          const isUnlocked = unlockedIds.has(a.id);
          return (
            <StaggerItem key={a.id}>
              <Card className={cn(!isUnlocked && "opacity-50")}>
                <CardContent className="flex items-start gap-3 pt-6">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                      isUnlocked ? "bg-gold-400/20 text-gold-500" : "bg-muted text-muted-foreground"
                    )}
                  >
                    <AchievementIcon iconKey={a.iconKey} className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.description}</p>
                    <p className="mt-1 text-xs font-medium text-accent">+{a.xpReward} XP</p>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          );
        })}
      </Stagger>
    </div>
  );
}
