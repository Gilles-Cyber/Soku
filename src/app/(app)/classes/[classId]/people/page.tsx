import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";

export default async function ClassPeoplePage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  await requireClassAccess(classId);

  const classRoom = await prisma.classRoom.findUniqueOrThrow({
    where: { id: classId },
    include: { teacher: { include: { user: true } } },
  });

  const enrollments = await prisma.enrollment.findMany({
    where: { classRoomId: classId },
    include: { user: true },
    orderBy: { user: { name: "asc" } },
  });

  return (
    <div className="space-y-6">
      <Reveal>
        <div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Enseignant·e
          </h2>
          <Card>
            <CardContent className="flex items-center gap-3 pt-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                {classRoom.teacher.user.name.charAt(0)}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{classRoom.teacher.user.name}</p>
                <p className="text-xs text-muted-foreground">{classRoom.teacher.user.email}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Élèves ({enrollments.length})
          </h2>
          {enrollments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun élève inscrit pour le moment.</p>
          ) : (
            <Card>
              <CardContent className="divide-y divide-border pt-6">
                {enrollments.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/15 text-sm font-semibold text-olive-700">
                      {e.user.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{e.user.name}</p>
                      <p className="text-xs text-muted-foreground">{e.user.email}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </Reveal>
    </div>
  );
}
