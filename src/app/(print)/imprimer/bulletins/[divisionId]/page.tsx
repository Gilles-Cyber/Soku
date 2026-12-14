import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { parsePeriod } from "@/lib/school/grading";
import { getDivisionForMember } from "@/lib/school/services/common";
import { buildClassBulletins } from "@/lib/school/services/bulletins";
import { BulletinSheet } from "@/components/gestion/bulletin-sheet";

export const metadata = { title: "Bulletins" };

/** Bulletins d'une classe (un par page A4) ou d'un seul Ã©lÃ¨ve (?eleve=). */
export default async function PrintBulletinsPage({ params, searchParams }: PageProps<"/imprimer/bulletins/[divisionId]">) {
  const { divisionId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.BULLETINS);
  const division = await guardPage(getDivisionForMember(member, divisionId, "bulletin"));
  const period = parsePeriod(typeof sp.periode === "string" ? sp.periode : "T1") ?? { kind: "TERM" as const, number: 1 };
  const data = await buildClassBulletins(member.schoolId, division.id, period);
  const only = typeof sp.eleve === "string" ? sp.eleve : null;
  const students = only ? data.students.filter((s) => s.id === only) : data.students;
  if (students.length === 0) return <p className="text-center text-sm">Aucun Ã©lÃ¨ve.</p>;
  return (
    <>
      {students.map((s) => (
        <BulletinSheet key={s.id} data={data} studentId={s.id} />
      ))}
    </>
  );
}
