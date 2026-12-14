import Link from "next/link";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatAverage, formatRank, parsePeriod, periodKey, periodLabel } from "@/lib/school/grading";
import { fullName, getDivisionForMember } from "@/lib/school/services/common";
import { buildClassBulletins } from "@/lib/school/services/bulletins";
import { CouncilForm, type CouncilRow } from "@/components/gestion/council-form";
import { LinkButton, PageHeader, SectionTitle, StatCard, TableWrap, td, th } from "@/components/gestion/ui";
import { cn } from "@/lib/utils";

export const metadata = { title: "Bulletins de la classe" };

export default async function DivisionBulletinsPage({ params, searchParams }: PageProps<"/gestion/bulletins/[divisionId]">) {
  const { divisionId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.BULLETINS);
  const division = await guardPage(getDivisionForMember(member, divisionId, "bulletin"));
  const period = parsePeriod(typeof sp.periode === "string" ? sp.periode : "T1") ?? { kind: "TERM" as const, number: 1 };
  const key = periodKey(period);
  const data = await buildClassBulletins(member.schoolId, division.id, period);
  const labels = { term: data.school.termLabel, sequence: data.school.sequenceLabel };
  const byId = new Map(data.students.map((s) => [s.id, s]));
  const ordered = [...data.report.students].sort(
    (a, b) => (a.rank?.rank ?? 9999) - (b.rank?.rank ?? 9999) || (byId.get(a.studentId)?.lastName ?? "").localeCompare(byId.get(b.studentId)?.lastName ?? "", "fr")
  );
  const rows: CouncilRow[] = ordered.map((r) => {
    const s = byId.get(r.studentId)!;
    const c = data.council.get(r.studentId);
    return {
      studentId: r.studentId,
      name: fullName(s),
      average: formatAverage(r.average),
      rank: formatRank(r.rank, s.sex),
      appreciation: c?.appreciation ?? "",
      decision: (c?.decision ?? "") as CouncilRow["decision"],
    };
  });
  const seqNumbers = data.sequences.map((s) => s.number);
  const termNumbers = [...new Set(data.sequences.map((s) => s.term.number))];
  const periods = [...seqNumbers.map((n) => `S${n}`), ...termNumbers.map((n) => `T${n}`), "A"];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={`Bulletins ${division.name} — ${periodLabel(period, labels)}`}
        description={`${data.students.length} élève(s) · ${division.academicYear.name}`}
        actions={
          <LinkButton href={`/imprimer/bulletins/${division.id}?periode=${key}`} variant="default">
            Imprimer les bulletins
          </LinkButton>
        }
      />
      <nav aria-label="Périodes" className="mb-6 flex flex-wrap gap-2">
        {periods.map((p) => {
          const parsed = parsePeriod(p)!;
          return (
            <Link
              key={p}
              href={`/gestion/bulletins/${division.id}?periode=${p}`}
              aria-current={p === key ? "page" : undefined}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                p === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
              )}
            >
              {periodLabel(parsed, labels)}
            </Link>
          );
        })}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Moyenne de la classe" value={formatAverage(data.report.stats.average)} />
        <StatCard label="Plus forte / plus faible" value={`${formatAverage(data.report.stats.max)} / ${formatAverage(data.report.stats.min)}`} />
        <StatCard
          label="Taux de réussite (≥ 10)"
          value={data.report.stats.successRate === null ? "—" : `${formatAverage(data.report.stats.successRate)} %`}
          tone="secondary"
        />
        <StatCard label="Classés" value={`${data.report.stats.count} / ${data.students.length}`} tone="accent" />
      </div>

      <SectionTitle>Moyennes par matière</SectionTitle>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Matière</th>
            <th className={th}>Coef.</th>
            <th className={th}>Moyenne</th>
            <th className={th}>Min / max</th>
            <th className={th}>Réussite</th>
          </tr>
        </thead>
        <tbody>
          {data.subjects.map((ds) => {
            const st = data.report.subjectStats.get(ds.subjectId);
            return (
              <tr key={ds.id}>
                <td className={td}>{ds.subject.name}</td>
                <td className={td}>{ds.coefficient}</td>
                <td className={td}>{formatAverage(st?.average)}</td>
                <td className={td}>
                  {formatAverage(st?.min)} / {formatAverage(st?.max)}
                </td>
                <td className={td}>{st?.successRate == null ? "—" : `${formatAverage(st.successRate)} %`}</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>

      <SectionTitle>Classement et conseil de classe</SectionTitle>
      {member.role === "SCHOOL_ADMIN" ? (
        <CouncilForm divisionId={division.id} period={key} rows={rows} />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Rang</th>
              <th className={th}>Élève</th>
              <th className={th}>Moyenne</th>
              <th className={th}>Appréciation du conseil</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.studentId}>
                <td className={td}>{r.rank}</td>
                <td className={td}>{r.name}</td>
                <td className={td}>{r.average}</td>
                <td className={td}>{r.appreciation || "—"}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
