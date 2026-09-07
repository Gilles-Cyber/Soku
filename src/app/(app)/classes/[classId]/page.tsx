import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { AnnouncementForm } from "@/components/classroom/announcement-form";
import { MessageSquareText } from "lucide-react";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function ClassStreamPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const { access } = await requireClassAccess(classId);

  const announcements = await prisma.announcement.findMany({
    where: { classRoomId: classId },
    orderBy: { createdAt: "desc" },
    include: { comments: true },
  });

  const authorIds = [...new Set(announcements.map((a) => a.authorId))];
  const authors = await prisma.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true },
  });
  const authorName = new Map(authors.map((a) => [a.id, a.name]));

  return (
    <div className="space-y-4">
      {access.canManage && <AnnouncementForm classId={classId} />}

      {announcements.length === 0 ? (
        <Reveal>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <MessageSquareText className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Aucune annonce publiée pour le moment.
              </p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="space-y-4">
          {announcements.map((a) => (
            <StaggerItem key={a.id}>
              <Card>
                <CardContent className="pt-6">
                  <div className="mb-2 flex items-center gap-2 text-sm">
                    <span className="font-medium text-foreground">
                      {authorName.get(a.authorId) ?? "Enseignant·e"}
                    </span>
                    <span className="text-muted-foreground">· {formatDate(a.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{a.body}</p>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
