import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getActiveYear } from "@/lib/school/services/common";
import { EmptyState, NoActiveYear, PageHeader, TableWrap, td, th } from "@/components/gestion/ui";

export const metadata = { title: "Bulletins" };

export default async function BulletinsIndexPage() {
  const member = await requireSchoolPage(PERM.BULLETINS);
  const year = await getActiveYear(member.schoolId);
  if (!year) return <NoActiveYear canCreate={member.role === "SCHOOL_ADMIN"} />;
  const school = await prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } });
  const [divisions, sequences] = await Promise.all([
    prisma.division.findMany({
      where: {
        schoolId: member.schoolId,
        academicYearId: year.id,
        ...(member.role === "TEACHER" ? { headTeacherId: member.id } : {}),
      },
      include: { level: true },
      orderBy: [{ level: { order: "asc" } }, { name: "asc" }],
    }),
    prisma.sequence.findMany({ where: { academicYearId: year.id }, include: { term: true }, orderBy: { number: "asc" } }),
  ]);
  const terms = [...new Map(sequences.map((s) => [s.term.number, s.term])).values()];
  const periods = [
    ...sequences.map((s) => ({ key: `S${s.number}`, label: `${school.sequenceLabel.slice(0, 1)}${s.number}` })),
    ...terms.map((t) => ({ key: `T${t.number}`, label: `${school.termLabel.slice(0, 1)}${t.number}` })),
    { key: "A", label: "Annuel" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Bulletins"
        description="Choisissez une classe et une période : synthèse, conseil de classe et impression (un bulletin A4 par élève)."
      />
      {divisions.length === 0 ? (
        <EmptyState>
          {member.role === "TEACHER" ? "Vous n'êtes professeur principal d'aucune classe." : "Aucune classe pour cette année."}
        </EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Classe</th>
              {periods.map((p) => (
                <th key={p.key} className={th}>
                  {p.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {divisions.map((d) => (
              <tr key={d.id}>
                <td className={td}>{d.name}</td>
                {periods.map((p) => (
                  <td key={p.key} className={td}>
                    <Link
                      href={`/gestion/bulletins/${d.id}?periode=${p.key}`}
                      className="rounded px-1 text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`Bulletins ${d.name} ${p.key}`}
                    >
                      Voir
                    </Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
