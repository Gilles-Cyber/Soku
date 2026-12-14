import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { getDivisionSubjectForMarks, getMarksGrid } from "@/lib/school/services/marks";
import { MarksGrid } from "@/components/gestion/marks-grid";
import { Notice, PageHeader } from "@/components/gestion/ui";
import { cn } from "@/lib/utils";

export const metadata = { title: "Saisie des notes" };

export default async function MarksEntryPage({ params, searchParams }: PageProps<"/gestion/notes/[divisionSubjectId]">) {
  const { divisionSubjectId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.MARKS);
  const ds = await guardPage(getDivisionSubjectForMarks(member, divisionSubjectId));
  const sequences = await prisma.sequence.findMany({
    where: { academicYearId: ds.division.academicYearId },
    orderBy: { number: "asc" },
  });
  const requested = typeof sp.sequence === "string" ? sp.sequence : "";
  const sequence =
    sequences.find((s) => s.id === requested) ??
    [...sequences].reverse().find((s) => !s.locked) ??
    sequences[0];
  if (!sequence) {
    return <Notice tone="warning">Aucune séquence pour cette année.</Notice>;
  }
  const grid = await guardPage(getMarksGrid(member, divisionSubjectId, sequence.id));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={`${ds.subject.name} — ${ds.division.name}`}
        description={`Coefficient ${ds.coefficient} · ${ds.teacher?.name ?? "sans enseignant"} · ${ds.division.academicYear.name}`}
      />
      <nav aria-label="Séquences" className="mb-4 flex flex-wrap gap-2">
        {sequences.map((s) => (
          <Link
            key={s.id}
            href={`/gestion/notes/${ds.id}?sequence=${s.id}`}
            aria-current={s.id === sequence.id ? "page" : undefined}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              s.id === sequence.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
            )}
          >
            {s.name}
            {s.locked ? " (verrouillée)" : ""}
          </Link>
        ))}
      </nav>
      {!grid.editable && (
        <Notice tone="warning">Cette séquence est verrouillée : seule la direction peut encore modifier les notes.</Notice>
      )}
      {grid.rows.length === 0 ? (
        <Notice>Aucun élève inscrit dans cette classe.</Notice>
      ) : (
        <MarksGrid
          key={sequence.id}
          divisionSubjectId={ds.id}
          sequenceId={sequence.id}
          rows={grid.rows}
          editable={grid.editable}
        />
      )}
      <p className="mt-6 text-sm">
        <Link href="/gestion/notes" className="text-primary underline">
          ← Toutes mes matières
        </Link>
      </p>
    </div>
  );
}
