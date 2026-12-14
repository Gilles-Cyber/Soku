import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { fullName } from "@/lib/school/services/common";
import { ReenrollTable, type ReenrollRow } from "@/components/gestion/reenroll-table";
import { EmptyState, LinkButton, PageHeader } from "@/components/gestion/ui";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Réinscriptions" };

const DECISION_LABEL: Record<string, string> = {
  ADMIS: "Admis",
  ADMIS_SOUS_RESERVE: "Admis sous réserve",
  REDOUBLE: "Redouble",
  EXCLU: "Exclu",
};

/** Lettre / suffixe de la classe (« 6e A » → « A ») pour proposer la classe correspondante. */
function suffix(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ").toLowerCase() : "";
}

export default async function ReenrollPage({ searchParams }: PageProps<"/gestion/eleves/reinscriptions">) {
  const member = await requireSchoolPage(PERM.SCOLARITE);
  const sp = await searchParams;
  const years = await prisma.academicYear.findMany({ where: { schoolId: member.schoolId }, orderBy: { startDate: "desc" } });
  const target = years.find((y) => y.id === sp.vers) ?? years.find((y) => y.isActive) ?? years[0];
  const sources = years.filter((y) => target && y.id !== target.id && y.startDate < target.startDate);
  const source = sources.find((y) => y.id === sp.depuis) ?? sources[0];

  const header = (
    <PageHeader
      title="Réinscriptions"
      description="Réinscrire en masse les élèves d'une année vers la suivante, avec une proposition de classe selon la décision du conseil de classe."
    />
  );
  if (!target || !source) {
    return (
      <div className="mx-auto max-w-5xl">
        {header}
        <EmptyState>
          Il faut deux années scolaires (l&apos;année précédente et la nouvelle).{" "}
          {member.role === "SCHOOL_ADMIN" && <LinkButton href="/gestion/structure">Créer la nouvelle année</LinkButton>}
        </EmptyState>
      </div>
    );
  }

  const [enrollments, decisions, targetDivisions, already] = await Promise.all([
    prisma.divisionEnrollment.findMany({
      where: { schoolId: member.schoolId, academicYearId: source.id, status: "ACTIVE", student: { status: "ACTIF" } },
      include: { student: true, division: { include: { level: true } } },
    }),
    prisma.councilDecision.findMany({ where: { schoolId: member.schoolId, academicYearId: source.id, period: "A" } }),
    prisma.division.findMany({
      where: { schoolId: member.schoolId, academicYearId: target.id },
      include: { level: true },
      orderBy: [{ level: { order: "asc" } }, { name: "asc" }],
    }),
    prisma.divisionEnrollment.findMany({ where: { schoolId: member.schoolId, academicYearId: target.id }, select: { studentId: true } }),
  ]);
  const done = new Set(already.map((a) => a.studentId));
  const decisionOf = new Map(decisions.map((d) => [d.studentId, d.decision]));
  const levels = await prisma.level.findMany({ where: { schoolId: member.schoolId }, orderBy: { order: "asc" } });

  const rows: ReenrollRow[] = enrollments
    .filter((e) => !done.has(e.studentId))
    .map((e) => {
      const decision = decisionOf.get(e.studentId) ?? null;
      const repeat = decision === "REDOUBLE";
      const idx = levels.findIndex((l) => l.id === e.division.levelId);
      const nextLevel = repeat ? e.division.level : levels[idx + 1];
      const candidates = nextLevel ? targetDivisions.filter((d) => d.levelId === nextLevel.id) : [];
      const match = candidates.find((d) => suffix(d.name) === suffix(e.division.name)) ?? candidates[0];
      return {
        studentId: e.studentId,
        name: fullName(e.student),
        matricule: e.student.matricule,
        fromDivision: e.division.name,
        decision: decision ? DECISION_LABEL[decision] : "Non saisie",
        suggestedDivisionId: decision === "EXCLU" ? "" : match?.id ?? "",
        repeating: repeat,
        selected: decision !== "EXCLU" && !!match,
      };
    })
    .sort((a, b) => a.fromDivision.localeCompare(b.fromDivision, "fr") || a.name.localeCompare(b.name, "fr"));

  return (
    <div className="mx-auto max-w-5xl">
      {header}
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="depuis" className="mb-1 block text-sm font-medium">
            Depuis
          </label>
          <Select id="depuis" name="depuis" defaultValue={source.id} className="w-40">
            {sources.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="vers" className="mb-1 block text-sm font-medium">
            Vers
          </label>
          <Select id="vers" name="vers" defaultValue={target.id} className="w-40">
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Afficher
        </Button>
      </form>
      {targetDivisions.length === 0 ? (
        <EmptyState>Créez d&apos;abord les classes de l&apos;année {target.name}.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>Tous les élèves de {source.name} sont déjà réinscrits en {target.name}.</EmptyState>
      ) : (
        <ReenrollTable
          targetYearId={target.id}
          rows={rows}
          divisions={targetDivisions.map((d) => ({ id: d.id, name: d.name }))}
        />
      )}
    </div>
  );
}
