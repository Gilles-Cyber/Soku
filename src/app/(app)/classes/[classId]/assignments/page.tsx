import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { CreateAssignmentDialog } from "@/components/classroom/create-assignment-dialog";
import { ClipboardList } from "lucide-react";

function formatDue(date: Date | null) {
  if (!date) return null;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export default async function ClassAssignmentsPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const { session, access } = await requireClassAccess(classId);

  const assignments = await prisma.assignment.findMany({
    where: { classRoomId: classId },
    orderBy: { createdAt: "desc" },
    include: {
      submissions: access.canManage
        ? { include: { grade: true } }
        : { where: { studentId: session.user.id }, include: { grade: true } },
      _count: { select: { submissions: true } },
    },
  });

  return (
    <div className="space-y-4">
      {access.canManage && (
        <div className="flex justify-end">
          <CreateAssignmentDialog classId={classId} />
        </div>
      )}

      {assignments.length === 0 ? (
        <Reveal>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <ClipboardList className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Aucun devoir pour le moment.</p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="space-y-3">
          {assignments.map((a) => {
            const mySubmission = a.submissions[0];
            return (
              <StaggerItem key={a.id}>
                <Link href={`/classes/${classId}/assignments/${a.id}`}>
                  <Card className="transition-shadow hover:shadow-md">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle>{a.title}</CardTitle>
                          <CardDescription>
                            {formatDue(a.dueAt) ? `Échéance : ${formatDue(a.dueAt)}` : "Pas d'échéance"}
                            {" · "}
                            {a.pointsPossible} pts
                          </CardDescription>
                        </div>
                        {access.canManage ? (
                          <Badge variant="outline">{a._count.submissions} rendu(s)</Badge>
                        ) : mySubmission?.grade ? (
                          <Badge variant="secondary">
                            {mySubmission.grade.score}/{a.pointsPossible}
                          </Badge>
                        ) : mySubmission?.submittedAt ? (
                          <Badge variant="accent">Rendu</Badge>
                        ) : (
                          <Badge variant="warning">À faire</Badge>
                        )}
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
              </StaggerItem>
            );
          })}
        </Stagger>
      )}
    </div>
  );
}
