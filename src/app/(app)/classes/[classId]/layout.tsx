import { prisma } from "@/lib/prisma";
import { requireClassAccess } from "@/lib/classroom";
import { Badge } from "@/components/ui/badge";
import { ClassTabs } from "@/components/classroom/class-tabs";
import { notFound } from "next/navigation";

export default async function ClassLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const { access } = await requireClassAccess(classId);

  const classRoom = await prisma.classRoom.findUnique({
    where: { id: classId },
    include: { teacher: { include: { user: true } } },
  });
  if (!classRoom) notFound();

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-foreground">{classRoom.name}</h1>
          <Badge>{classRoom.subject}</Badge>
          {access.canManage && (
            <Badge variant="accent" className="font-mono">
              Code : {classRoom.joinCode}
            </Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Enseignant·e : {classRoom.teacher.user.name}
        </p>
      </div>
      <ClassTabs classId={classId} />
      <div className="py-6">{children}</div>
    </div>
  );
}
