import type { ClassBulletins } from "@/lib/school/services/bulletins";
import { formatAverage, formatMark, formatRank, periodLabel } from "@/lib/school/grading";
import { formatDateFr, fullName } from "@/lib/school/services/common";
import { DISCIPLINE_LABEL } from "@/lib/school/services/vie-scolaire";
import { DocumentHeader } from "@/components/gestion/document-header";

const DECISION_LABEL = {
  ADMIS: "Admis(e) en classe supérieure",
  ADMIS_SOUS_RESERVE: "Admis(e) sous réserve",
  REDOUBLE: "Redouble",
  EXCLU: "Exclu(e)",
} as const;

const cell = "border border-black/60 px-1 py-0.5";

/** Bulletin A4 d'un élève (une page). */
export function BulletinSheet({ data, studentId }: { data: ClassBulletins; studentId: string }) {
  const student = data.students.find((s) => s.id === studentId);
  const report = data.report.students.find((r) => r.studentId === studentId);
  if (!student || !report) return null;
  const labels = { term: data.school.termLabel, sequence: data.school.sequenceLabel };
  const att = data.attendance.get(studentId);
  const discipline = data.discipline.get(studentId) ?? [];
  const council = data.council.get(studentId);
  const isYear = data.period.kind === "YEAR";
  const lineBySubject = new Map(report.lines.map((l) => [l.subjectId, l]));
  const groups: { name: string; items: typeof data.subjects }[] = [];
  for (const ds of data.subjects) {
    const name = ds.subject.group ?? "";
    const g = groups.at(-1);
    if (g && g.name === name) g.items.push(ds);
    else groups.push({ name, items: [ds] });
  }
  const showGroups = groups.length > 1 || (groups[0]?.name ?? "") !== "";

  return (
    <article className="print-page mx-auto mb-8 w-full max-w-[210mm] bg-white p-6 text-[11px] leading-tight text-black shadow-md print:mb-0 print:max-w-none print:p-0 print:shadow-none">
      <DocumentHeader school={data.school} />

      <h1 className="my-2 text-center text-sm font-bold uppercase tracking-wide">
        Bulletin de notes — {periodLabel(data.period, labels)} — Année scolaire {data.division.academicYear.name}
      </h1>

      <section className="mb-2 flex gap-3 border border-black/60 p-2">
        <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-0.5">
          <div>
            <dt className="inline font-semibold">Nom et prénoms : </dt>
            <dd className="inline">{fullName(student)}</dd>
          </div>
          <div>
            <dt className="inline font-semibold">Matricule : </dt>
            <dd className="inline">{student.matricule}</dd>
          </div>
          <div>
            <dt className="inline font-semibold">Né(e) le : </dt>
            <dd className="inline">
              {student.birthDate ? formatDateFr(student.birthDate) : "—"}
              {student.birthPlace ? ` à ${student.birthPlace}` : ""}
            </dd>
          </div>
          <div>
            <dt className="inline font-semibold">Sexe : </dt>
            <dd className="inline">{student.sex === "F" ? "Féminin" : "Masculin"}</dd>
          </div>
          <div>
            <dt className="inline font-semibold">Classe : </dt>
            <dd className="inline">
              {data.division.name} · Effectif : {data.students.length}
            </dd>
          </div>
          <div>
            <dt className="inline font-semibold">Redoublant(e) : </dt>
            <dd className="inline">{student.repeating ? "Oui" : "Non"}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline font-semibold">Professeur principal : </dt>
            <dd className="inline">{data.division.headTeacher?.name ?? "—"}</dd>
          </div>
        </dl>
        {student.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={student.photoUrl} alt="" className="h-24 w-20 border border-black/60 object-cover" />
        ) : (
          <div className="flex h-24 w-20 items-center justify-center border border-black/60 text-[9px] text-black/50">Photo</div>
        )}
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-black/5">
            <th className={`${cell} text-left`}>Matière</th>
            <th className={cell}>Coef.</th>
            {data.report.columnLabels.map((l) => (
              <th key={l} className={cell}>
                {l}
              </th>
            ))}
            <th className={cell}>Moy./20</th>
            <th className={cell}>M × C</th>
            <th className={cell}>Rang</th>
            <th className={`${cell} text-left`}>Appréciation</th>
            <th className={`${cell} text-left`}>Professeur</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <GroupRows key={g.name} show={showGroups} name={g.name} colSpan={7 + data.report.columnLabels.length}>
              {g.items.map((ds) => {
                const line = lineBySubject.get(ds.subjectId);
                return (
                  <tr key={ds.id}>
                    <td className={cell}>{ds.subject.name}</td>
                    <td className={`${cell} text-center`}>{ds.coefficient}</td>
                    {(line?.columns ?? []).map((c) => (
                      <td key={c.label} className={`${cell} text-center tabular-nums`}>
                        {typeof c.value === "number" ? formatAverage(c.value) : formatMark(c.value)}
                      </td>
                    ))}
                    <td className={`${cell} text-center font-semibold tabular-nums`}>
                      {line?.nonClasse ? "NC" : formatAverage(line?.average)}
                    </td>
                    <td className={`${cell} text-center tabular-nums`}>{formatAverage(line?.points)}</td>
                    <td className={`${cell} text-center`}>{line?.rank ? formatRank(line.rank, student.sex) : "—"}</td>
                    <td className={cell}>{line?.appreciation}</td>
                    <td className={cell}>{ds.teacher?.name ?? ""}</td>
                  </tr>
                );
              })}
            </GroupRows>
          ))}
          <tr className="bg-black/5 font-semibold">
            <td className={cell}>Totaux</td>
            <td className={`${cell} text-center`}>{report.totalCoef}</td>
            <td className={cell} colSpan={data.report.columnLabels.length + 1} />
            <td className={`${cell} text-center tabular-nums`}>{formatAverage(report.totalPoints)}</td>
            <td className={cell} colSpan={3} />
          </tr>
        </tbody>
      </table>

      <section className="mt-2 grid grid-cols-3 gap-2">
        <div className="border border-black/60 p-2">
          <p className="font-semibold uppercase">Résultats de l&apos;élève</p>
          <p className="mt-1 text-sm font-bold">Moyenne : {formatAverage(report.average)} / 20</p>
          <p>
            Rang : <strong>{formatRank(report.rank, student.sex)}</strong> sur {data.students.length}
          </p>
          <p>Appréciation : {report.appreciation || "—"}</p>
          {isYear && (
            <p className="mt-1">
              {report.termAverages.map((t) => `${data.school.termLabel.slice(0, 1)}${t.termNumber} : ${formatAverage(t.average)}`).join(" · ")}
            </p>
          )}
        </div>
        <div className="border border-black/60 p-2">
          <p className="font-semibold uppercase">Profil de la classe</p>
          <p className="mt-1">Moyenne de la classe : {formatAverage(data.report.stats.average)}</p>
          <p>Plus forte moyenne : {formatAverage(data.report.stats.max)}</p>
          <p>Plus faible moyenne : {formatAverage(data.report.stats.min)}</p>
          <p>
            Taux de réussite : {data.report.stats.successRate === null ? "—" : `${formatAverage(data.report.stats.successRate)} %`}
          </p>
        </div>
        <div className="border border-black/60 p-2">
          <p className="font-semibold uppercase">Assiduité et discipline</p>
          <p className="mt-1">Absences justifiées : {formatAverage(att?.justifiedHours ?? 0)} h</p>
          <p>Absences non justifiées : {formatAverage(att?.unjustifiedHours ?? 0)} h</p>
          <p>Retards : {att?.lateCount ?? 0}</p>
          <p>
            Sanctions :{" "}
            {discipline.length === 0
              ? "aucune"
              : discipline.map((d) => `${DISCIPLINE_LABEL[d.type]} (${formatDateFr(d.date)})`).join(", ")}
          </p>
        </div>
      </section>

      <section className="mt-2 border border-black/60 p-2">
        <p className="font-semibold uppercase">Appréciation du conseil de classe</p>
        <p className="mt-1 min-h-6">{council?.appreciation ?? ""}</p>
        {isYear && (
          <p className="mt-1 font-semibold">Décision : {council?.decision ? DECISION_LABEL[council.decision] : "—"}</p>
        )}
      </section>

      <section className="mt-3 grid grid-cols-3 gap-2 text-center">
        {["Le Professeur principal", "Le Chef d'établissement", "Le Parent / tuteur"].map((t) => (
          <div key={t} className="h-20 border border-black/60 p-1">
            <p className="font-semibold">{t}</p>
          </div>
        ))}
      </section>
      <p className="mt-2 text-center text-[9px] text-black/60">
        Document édité le {formatDateFr(new Date())} avec SOKU. Ce bulletin ne comporte ni rature ni surcharge.
      </p>
    </article>
  );
}

function GroupRows({ show, name, colSpan, children }: { show: boolean; name: string; colSpan: number; children: React.ReactNode }) {
  return (
    <>
      {show && (
        <tr>
          <td className={`${cell} bg-black/[0.03] font-semibold italic`} colSpan={colSpan}>
            {name.replace(/^\d+\.\s*/, "") || "Autres matières"}
          </td>
        </tr>
      )}
      {children}
    </>
  );
}
