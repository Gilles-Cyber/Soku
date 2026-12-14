import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { ROLE_LABEL } from "@/lib/nav";
import { getParentChildrenOverview } from "@/lib/parent";
import { ChildOverviewCard } from "@/components/parent/child-overview-card";
import { loadSchoolMember } from "@/lib/school/member";
import { AccountantDashboard, DirectionDashboard, SecretaryDashboard } from "@/components/gestion/dashboards";
import { Notice } from "@/components/gestion/ui";

const WELCOME_COPY: Record<string, { title: string; subtitle: string }> = {
  SCHOOL_ADMIN: {
    title: "Pilotez votre établissement",
    subtitle: "Effectifs, notes, présences, frais de scolarité et vie de l'école, en un coup d'œil.",
  },
  ACCOUNTANT: {
    title: "L'économat en un coup d'œil",
    subtitle: "Encaissements du jour, recouvrement et relances des familles.",
  },
  SECRETARY: {
    title: "Le secrétariat au quotidien",
    subtitle: "Inscriptions, absences, discipline et communication avec les familles.",
  },
  TEACHER: {
    title: "Prêt pour vos classes ?",
    subtitle: "Créez une classe, postez un devoir, et notez vos élèves.",
  },
  STUDENT: {
    title: "Prêt à apprendre aujourd'hui ?",
    subtitle: "Rejoignez une classe, discutez avec l'IA tutrice, ou continuez votre série.",
  },
  PARENT: {
    title: "Suivez la réussite de votre enfant",
    subtitle: "Consultez ses notes et trouvez le bon répétiteur.",
  },
  TUTOR: {
    title: "Faites-vous connaître",
    subtitle: "Complétez votre profil pour recevoir des demandes de parents.",
  },
};

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const sp = await searchParams;

  const copy = WELCOME_COPY[session.user.role] ?? WELCOME_COPY.STUDENT;

  return (
    <div className="mx-auto max-w-5xl">
      {sp.acces === "refuse" && (
        <Notice tone="warning">Vous n&apos;avez pas accès à cette page avec votre rôle.</Notice>
      )}
      <Reveal>
        <div className="mb-8 rounded-2xl bg-gradient-soku p-8 text-white shadow-lg">
          <p className="text-sm font-medium text-white/80">
            {ROLE_LABEL[session.user.role]} · {session.user.name}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold">{copy.title}</h1>
          <p className="mt-2 max-w-xl text-white/90">{copy.subtitle}</p>
        </div>
      </Reveal>

      <DashboardBody role={session.user.role} userId={session.user.id} schoolId={session.user.schoolId} />
    </div>
  );
}

async function DashboardBody({
  role,
  userId,
  schoolId,
}: {
  role: string;
  userId: string;
  schoolId: string | null;
}) {
  if (role === "PARENT") {
    const overviews = await getParentChildrenOverview(userId);
    const schoolLink = (
      <Link
        href="/mes-enfants"
        className="mb-4 flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Bulletins, absences, emploi du temps et frais de scolarité
        <span className="text-primary">Mes enfants â†’</span>
      </Link>
    );
    if (overviews.length === 0) {
      return (
        <Reveal delay={0.1}>
          {schoolLink}
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Aucun enfant lié à votre compte pour le moment.
            </CardContent>
          </Card>
        </Reveal>
      );
    }
    return (
      <>
        {schoolLink}
        <Stagger className="grid gap-4 sm:grid-cols-2">
          {overviews.map((o) => (
            <StaggerItem key={o.student.userId}>
              <ChildOverviewCard overview={o} />
            </StaggerItem>
          ))}
        </Stagger>
      </>
    );
  }

  if (role === "TEACHER") {
    const classes = await prisma.classRoom.findMany({
      where: { teacher: { userId }, archived: false },
      include: { _count: { select: { enrollments: true } } },
      orderBy: { createdAt: "desc" },
      take: 4,
    });
    return (
      <Reveal delay={0.1}>
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            { href: "/gestion/notes", label: "Saisir des notes" },
            { href: "/gestion/presences", label: "Faire l'appel" },
            { href: "/gestion/emploi-du-temps", label: "Mon emploi du temps" },
          ].map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {q.label}
            </Link>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Vos classes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {classes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                <Link href="/classes" className="text-accent hover:underline">
                  Créez votre première classe →
                </Link>
              </p>
            ) : (
              classes.map((c) => (
                <Link
                  key={c.id}
                  href={`/classes/${c.id}`}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted"
                >
                  <span className="font-medium text-foreground">{c.name}</span>
                  <Badge variant="outline">{c._count.enrollments} élève(s)</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </Reveal>
    );
  }

  if (role === "STUDENT") {
    const [enrollments, studentProfile] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId },
        include: { classRoom: true },
        take: 4,
        orderBy: { joinedAt: "desc" },
      }),
      prisma.studentProfile.findUnique({ where: { userId } }),
    ]);
    return (
      <div className="space-y-4">
        {studentProfile && (
          <Reveal delay={0.05}>
            <Link href="/achievements">
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between pt-6">
                  <div>
                    <p className="text-xs text-muted-foreground">Niveau {studentProfile.level}</p>
                    <p className="text-lg font-bold text-primary">{studentProfile.xp} XP</p>
                  </div>
                  {studentProfile.streakDays > 0 && (
                    <Badge variant="warning">{studentProfile.streakDays} jours de suite</Badge>
                  )}
                </CardContent>
              </Card>
            </Link>
          </Reveal>
        )}
        <Reveal delay={0.1}>
          <Card>
            <CardHeader>
              <CardTitle>Vos classes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {enrollments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  <Link href="/classes" className="text-accent hover:underline">
                    Rejoignez votre première classe →
                  </Link>
                </p>
              ) : (
                enrollments.map((e) => (
                  <Link
                    key={e.id}
                    href={`/classes/${e.classRoomId}`}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted"
                  >
                    <span className="font-medium text-foreground">{e.classRoom.name}</span>
                    <Badge variant="outline">{e.classRoom.subject}</Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </Reveal>
      </div>
    );
  }

  if (role === "SCHOOL_ADMIN" || role === "ACCOUNTANT" || role === "SECRETARY") {
    // Rôle et école relus en base (pas de confiance dans un JWT périmé).
    const member = await loadSchoolMember(userId, ["SCHOOL_ADMIN", "ACCOUNTANT", "SECRETARY"]);
    if (member?.role === "ACCOUNTANT") return <AccountantDashboard schoolId={member.schoolId} />;
    if (member?.role === "SECRETARY") return <SecretaryDashboard schoolId={member.schoolId} />;
    if (!member) return null;
    schoolId = member.schoolId;
  }

  if (role === "SCHOOL_ADMIN" && schoolId) {
    const [classCount, userCount] = await Promise.all([
      prisma.classRoom.count({ where: { schoolId } }),
      prisma.user.count({ where: { schoolId } }),
    ]);
    return (
      <Reveal delay={0.1}>
        <DirectionDashboard schoolId={schoolId} />
        <h2 className="mb-3 mt-8 font-display text-lg font-bold">Pédagogie en ligne</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold text-primary">{classCount}</p>
              <p className="text-sm text-muted-foreground">Cours en ligne</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold text-primary">{userCount}</p>
              <p className="text-sm text-muted-foreground">Membres de l&apos;école</p>
            </CardContent>
          </Card>
        </div>
      </Reveal>
    );
  }

  if (role === "TUTOR") {
    const profile = await prisma.tutorProfile.findUnique({ where: { userId } });
    const pendingCount = profile
      ? await prisma.tutorContact.count({ where: { tutorId: profile.id, status: "PENDING" } })
      : 0;
    return (
      <Reveal delay={0.1}>
        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-sm text-muted-foreground">Demandes en attente</p>
              <p className="text-2xl font-bold text-primary">{pendingCount}</p>
            </div>
            <Link href="/tutor-inbox" className="text-sm text-accent hover:underline">
              Voir les demandes →
            </Link>
          </CardContent>
        </Card>
      </Reveal>
    );
  }

  return null;
}
