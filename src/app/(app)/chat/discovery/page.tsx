import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { MessagesSquare } from "lucide-react";

export default async function DiscoveryRoomsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const rooms = await prisma.chatRoom.findMany({
    where: { type: "DISCOVERY" },
    include: { _count: { select: { messages: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-foreground">
            Salons de découverte
          </h1>
          <p className="text-sm text-muted-foreground">
            Discutez avec des élèves d&apos;autres écoles, par centre d&apos;intérêt.
          </p>
        </div>
      </Reveal>

      <Stagger className="grid gap-3 sm:grid-cols-2">
        {rooms.map((room) => (
          <StaggerItem key={room.id}>
            <Link href={`/chat/discovery/${room.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-accent">
                      <MessagesSquare className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{room.topic}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {room._count.messages} message(s)
                      </p>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>

      {rooms.length === 0 && (
        <Reveal delay={0.1}>
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Aucun salon disponible pour le moment.
            </CardContent>
          </Card>
        </Reveal>
      )}
    </div>
  );
}
