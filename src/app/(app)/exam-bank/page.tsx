import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ExamCard } from "@/components/exam-bank/exam-card";
import { ExamFilterBar } from "@/components/exam-bank/exam-filter-bar";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { Archive, Plus } from "lucide-react";

export default async function ExamBankPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; level?: string; year?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const params = await searchParams;
  const exams = await prisma.examArchive.findMany({
    where: {
      ...(params.subject ? { subject: { contains: params.subject, mode: "insensitive" } } : {}),
      ...(params.level ? { level: { contains: params.level, mode: "insensitive" } } : {}),
      ...(params.year ? { year: Number(params.year) } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  const canUpload = session.user.role === "TEACHER" || session.user.role === "SCHOOL_ADMIN";

  return (
    <div className="mx-auto max-w-5xl">
      <Reveal>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Banque d&apos;épreuves
            </h1>
            <p className="text-sm text-muted-foreground">
              Des années d&apos;épreuves archivées, prêtes à réviser.
            </p>
          </div>
          {canUpload && (
            <Link href="/exam-bank/upload" className={buttonVariants({})}>
              <Plus className="h-4 w-4" />
              Ajouter une épreuve
            </Link>
          )}
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="mb-6">
          <ExamFilterBar />
        </div>
      </Reveal>

      {exams.length === 0 ? (
        <Reveal delay={0.1}>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Archive className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Aucune épreuve ne correspond à ces critères.
              </p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="grid gap-4 sm:grid-cols-2">
          {exams.map((e) => (
            <StaggerItem key={e.id}>
              <ExamCard exam={e} />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
