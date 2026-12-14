import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PERM } from "@/lib/school/permissions";
import { parsePeriod } from "@/lib/school/grading";
import { canUserViewStudent } from "@/lib/school/services/portal";
import { buildStudentBulletin } from "@/lib/school/services/student-bulletin";
import { BulletinSheet } from "@/components/gestion/bulletin-sheet";

export const metadata = { title: "Bulletin" };

/** Bulletin d'un Ã©lÃ¨ve pour son parent liÃ©, l'Ã©lÃ¨ve lui-mÃªme ou la direction / le secrÃ©tariat. */
export default async function StudentBulletinPage({ params, searchParams }: PageProps<"/imprimer/eleve/[studentId]/bulletin">) {
  const { studentId } = await params;
  const sp = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const staff = PERM.BULLETINS.filter((r) => r !== "TEACHER");
  if (!(await canUserViewStudent(session.user.id, studentId, staff))) notFound();
  const period = parsePeriod(typeof sp.periode === "string" ? sp.periode : null);
  if (!period) notFound();
  const data = await buildStudentBulletin(studentId, period);
  if (!data) notFound();
  return <BulletinSheet data={data} studentId={studentId} />;
}
