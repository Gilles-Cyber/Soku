import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
import { CalendarDays } from "lucide-react";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function CalendarPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let classRoomIds: string[] = [];
  if (session.user.role === "TEACHER") {
    const classes = await prisma.classRoom.findMany({
      where: { teacher: { userId: session.user.id } },
      select: { id: true },
    });
    classRoomIds = classes.map((c) => c.id);
  } else if (session.user.role === "STUDENT") {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: session.user.id },
      select: { classRoomId: true },
    });
    classRoomIds = enrollments.map((e) => e.classRoomId);
  }

  const events = await prisma.calendarEvent.findMany({
    where: { classRoomId: { in: classRoomIds }, startAt: { gte: new Date() } },
    include: { classRoom: true },
    orderBy: { startAt: "asc" },
    take: 30,
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-6 font-display text-2xl font-bold text-foreground">
          Calendrier
        </h1>
        {events.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <CalendarDays className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Aucune échéance à venir.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {events.map((e) => (
              <Link key={e.id} href={e.classRoomId ? `/classes/${e.classRoomId}` : "#"}>
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center gap-4 pt-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-gold-500">
                      <CalendarDays className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{e.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(e.startAt)}
                        {e.classRoom ? ` · ${e.classRoom.name}` : ""}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  );
}
