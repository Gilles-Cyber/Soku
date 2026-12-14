import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parentStudentIds } from "@/lib/school/services/portal";
import { fullName } from "@/lib/school/services/common";
import { EmptyState, PageHeader } from "@/components/gestion/ui";

export const metadata = { title: "Mes enfants" };

export default async function MyChildrenPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (user?.role !== "PARENT") redirect("/dashboard?acces=refuse");
  const ids = await parentStudentIds(session.user.id);
  const children = await prisma.student.findMany({
    where: { id: { in: ids } },
    include: {
      school: { select: { name: true } },
      enrollments: { where: { academicYear: { isActive: true } }, include: { division: { select: { name: true } } } },
    },
    orderBy: { firstNames: "asc" },
  });
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Mes enfants" description="Notes, bulletins, absences, discipline, emploi du temps et frais de scolaritÃ©." />
      {children.length === 0 ? (
        <EmptyState>
          Aucun enfant n&apos;est encore liÃ© Ã  votre compte. Communiquez l&apos;adresse email de votre compte au secrÃ©tariat de l&apos;Ã©tablissement.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {children.map((c) => (
            <Link
              key={c.id}
              href={`/mes-enfants/${c.id}`}
              className="rounded-xl border border-border bg-card p-4 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <p className="font-semibold">{fullName(c)}</p>
              <p className="text-sm text-muted-foreground">
                {c.school.name} Â· {c.enrollments[0]?.division.name ?? "non inscrit(e)"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
