import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { CreateClassDialog } from "@/components/classroom/create-class-dialog";
import { JoinClassDialog } from "@/components/classroom/join-class-dialog";
import { GraduationCap } from "lucide-react";

async function getClasses(user: { id: string; role: string; schoolId: string | null }) {
  const include = {
    _count: { select: { enrollments: true } },
    teacher: { include: { user: true } },
  } as const;

  if (user.role === "TEACHER") {
    return prisma.classRoom.findMany({
      where: { teacher: { userId: user.id }, archived: false },
      include,
      orderBy: { createdAt: "desc" },
    });
  }
  if (user.role === "STUDENT") {
    return prisma.classRoom.findMany({
      where: { enrollments: { some: { userId: user.id } }, archived: false },
      include,
      orderBy: { createdAt: "desc" },
    });
  }
  if (user.role === "SCHOOL_ADMIN" && user.schoolId) {
    return prisma.classRoom.findMany({
      where: { schoolId: user.schoolId, archived: false },
      include,
      orderBy: { createdAt: "desc" },
    });
  }
  return [];
}

export default async function ClassesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const classes = await getClasses(session.user);
  const role = session.user.role;

  return (
    <div className="mx-auto max-w-5xl">
      <Reveal>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {role === "STUDENT" ? "Mes classes" : "Classes"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {role === "TEACHER" && "Créez une classe et partagez son code avec vos élèves."}
              {role === "STUDENT" && "Rejoignez une classe avec le code fourni par votre enseignant."}
              {role === "SCHOOL_ADMIN" && "Toutes les classes de votre école."}
            </p>
          </div>
          <div className="flex gap-2">
            {role === "TEACHER" && <CreateClassDialog />}
            {role === "STUDENT" && <JoinClassDialog />}
          </div>
        </div>
      </Reveal>

      {classes.length === 0 ? (
        <Reveal delay={0.1}>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <GraduationCap className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="font-medium text-foreground">Aucune classe pour le moment</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {role === "TEACHER"
                  ? "Créez votre première classe pour commencer à publier des devoirs."
                  : role === "STUDENT"
                    ? "Utilisez un code de classe pour rejoindre votre premier cours."
                    : "Aucune classe n'a encore été créée dans votre école."}
              </p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="grid gap-4 sm:grid-cols-2">
          {classes.map((c) => (
            <StaggerItem key={c.id}>
              <Link href={`/classes/${c.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle>{c.name}</CardTitle>
                      {role === "TEACHER" && (
                        <Badge variant="accent" className="shrink-0 font-mono">
                          {c.joinCode}
                        </Badge>
                      )}
                    </div>
                    <CardDescription>{c.subject}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center gap-4 pt-0 text-sm text-muted-foreground">
                    <span>{c._count.enrollments} élève{c._count.enrollments > 1 ? "s" : ""}</span>
                    {role !== "TEACHER" && <span>· {c.teacher.user.name}</span>}
                  </CardContent>
                </Card>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
