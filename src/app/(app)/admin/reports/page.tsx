import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
import { Flag } from "lucide-react";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export default async function AdminReportsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "SCHOOL_ADMIN") redirect("/dashboard");

  const reports = await prisma.report.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const userIds = [
    ...new Set(reports.flatMap((r) => [r.reporterId, r.targetUserId].filter((v): v is string => Boolean(v)))),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true },
  });
  const userName = new Map(users.map((u) => [u.id, u.name]));

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-6 font-display text-2xl font-bold text-foreground">
          Signalements ({reports.length})
        </h1>
        {reports.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Flag className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Aucun signalement pour le moment.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id}>
                <CardContent className="pt-6">
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">
                      {userName.get(r.reporterId) ?? "Utilisateur"} a signalé{" "}
                      {r.targetUserId ? (userName.get(r.targetUserId) ?? "un utilisateur") : "un message"}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{r.reason}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  );
}
