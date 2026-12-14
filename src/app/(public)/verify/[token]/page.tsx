import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { findStudentByCardToken } from "@/lib/school/services/portal";
import { getActiveYear } from "@/lib/school/services/common";

export const dynamic = "force-dynamic";
export const metadata = { title: "VÃ©rification de carte scolaire" };

/** VÃ©rification d'une carte scolaire (QR) : nom, classe, photo et inscription de l'annÃ©e, rien d'autre. */
export default async function VerifyCardPage({ params }: PageProps<"/verify/[token]">) {
  const { token } = await params;
  const student = await findStudentByCardToken(token);
  if (!student) notFound();
  const [school, year] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: student.schoolId }, select: { name: true } }),
    getActiveYear(student.schoolId),
  ]);
  const enrollment = year
    ? await prisma.divisionEnrollment.findUnique({
        where: { studentId_academicYearId: { studentId: student.id, academicYearId: year.id } },
        include: { division: { select: { name: true } } },
      })
    : null;
  const valid = !!enrollment && enrollment.status === "ACTIVE" && student.status === "ACTIF";
  return (
    <div className="mx-auto max-w-sm rounded-xl border border-border bg-card p-6 text-center">
      <p className="text-sm text-muted-foreground">{school.name}</p>
      {student.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={student.photoUrl} alt="" className="mx-auto my-4 h-32 w-24 rounded-lg border border-border object-cover" />
      )}
      <h1 className="mt-2 font-display text-xl font-bold">
        {student.lastName.toUpperCase()} {student.firstNames}
      </h1>
      {valid ? (
        <>
          <p className="mt-1">Classe : {enrollment.division.name}</p>
          <p className="mt-4 rounded-lg bg-secondary/15 px-3 py-2 font-semibold text-secondary">Inscrit(e) pour l&apos;annÃ©e {year!.name}</p>
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 font-semibold text-destructive">
          Aucune inscription valide pour l&apos;annÃ©e en cours.
        </p>
      )}
    </div>
  );
}
