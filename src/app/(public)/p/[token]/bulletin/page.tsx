import { notFound } from "next/navigation";
import { findStudentByParentToken } from "@/lib/school/services/portal";
import { buildStudentBulletin } from "@/lib/school/services/student-bulletin";
import { parsePeriod } from "@/lib/school/grading";
import { BulletinSheet } from "@/components/gestion/bulletin-sheet";
import { PrintButton } from "@/components/gestion/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bulletin" };

export default async function ParentTokenBulletinPage({ params, searchParams }: PageProps<"/p/[token]/bulletin">) {
  const { token } = await params;
  const sp = await searchParams;
  const student = await findStudentByParentToken(token);
  if (!student) notFound();
  const period = parsePeriod(typeof sp.periode === "string" ? sp.periode : null);
  if (!period) notFound();
  const data = await buildStudentBulletin(student.id, period);
  if (!data) notFound();
  return (
    <>
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <BulletinSheet data={data} studentId={student.id} />
    </>
  );
}
