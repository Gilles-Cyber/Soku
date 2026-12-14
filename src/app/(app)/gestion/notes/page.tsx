import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getActiveYear } from "@/lib/school/services/common";
import { listMarkableSubjects } from "@/lib/school/services/marks";
import { EmptyState, NoActiveYear, PageHeader, TableWrap, td, th } from "@/components/gestion/ui";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Saisie des notes" };

export default async function MarksIndexPage() {
  const member = await requireSchoolPage(PERM.MARKS);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const [subjects, sequences] = await Promise.all([
    listMarkableSubjects(member, year.id),
    prisma.sequence.findMany({ where: { academicYearId: year.id }, orderBy: { number: "asc" } }),
  ]);
  const counts = await prisma.mark.groupBy({
    by: ["divisionSubjectId", "sequenceId"],
    where: { schoolId: member.schoolId, divisionSubjectId: { in: subjects.map((s) => s.id) } },
    _count: { _all: true },
  });
  const countOf = new Map(counts.map((c) => [`${c.divisionSubjectId}|${c.sequenceId}`, c._count._all]));
  const effectifs = await prisma.divisionEnrollment.groupBy({
    by: ["divisionId"],
    where: { academicYearId: year.id, status: "ACTIVE", divisionId: { in: [...new Set(subjects.map((s) => s.divisionId))] } },
    _count: { _all: true },
  });
  const effectifOf = new Map(effectifs.map((e) => [e.divisionId, e._count._all]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Saisie des notes"
        description={
          member.role === "TEACHER"
            ? "Vos matières attribuées. Choisissez une séquence pour saisir les notes."
            : "Toutes les matières de l'établissement. Les séquences verrouillées restent modifiables par la direction."
        }
      />
      {subjects.length === 0 ? (
        <EmptyState>Aucune matière ne vous est attribuée pour l&apos;année {year.name}.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Classe</th>
              <th className={th}>Matière</th>
              <th className={th}>Coef.</th>
              {sequences.map((s) => (
                <th key={s.id} className={th}>
                  S{s.number}
                  {s.locked && <span className="sr-only"> (verrouillée)</span>}
                  {s.locked && <Lock className="ml-1 inline h-3 w-3" aria-hidden />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map((ds) => {
              const eff = effectifOf.get(ds.divisionId) ?? 0;
              return (
                <tr key={ds.id}>
                  <td className={td}>{ds.division.name}</td>
                  <td className={td}>
                    {ds.subject.name}
                    {member.role !== "TEACHER" && <span className="block text-xs text-muted-foreground">{ds.teacher?.name ?? "Sans enseignant"}</span>}
                  </td>
                  <td className={td}>{ds.coefficient}</td>
                  {sequences.map((s) => {
                    const n = countOf.get(`${ds.id}|${s.id}`) ?? 0;
                    return (
                      <td key={s.id} className={td}>
                        <Link
                          href={`/gestion/notes/${ds.id}?sequence=${s.id}`}
                          className="inline-flex min-w-14 justify-center rounded-md px-2 py-1 text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`${ds.division.name} ${ds.subject.name} séquence ${s.number} : ${n} note(s) sur ${eff}`}
                        >
                          {n === 0 ? <span className="text-muted-foreground">Saisir</span> : n >= eff ? <Badge variant="secondary">{n}/{eff}</Badge> : `${n}/${eff}`}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
