import Link from "next/link";
import type { PortalData } from "@/lib/school/services/portal";
import { ATTENDANCE_LABEL } from "@/lib/school/attendance";
import { formatAverage, formatMark, periodLabel } from "@/lib/school/grading";
import { PAYMENT_METHOD_LABEL, formatXAF } from "@/lib/school/fees";
import { formatDateFr, fullName } from "@/lib/school/services/common";
import { DISCIPLINE_LABEL } from "@/lib/school/services/vie-scolaire";
import { TimetableGrid } from "@/components/gestion/timetable-grid";

type Ready = Extract<PortalData, { enrollment: unknown }>;

const box = "rounded-xl border border-border bg-card p-4";
const h2 = "mb-3 font-display text-lg font-bold text-foreground";
const th = "border-b border-border px-2 py-1.5 text-left text-xs font-semibold uppercase text-muted-foreground";
const td = "border-b border-border px-2 py-1.5";

/** Vue en lecture seule d'un élève pour les parents (connectés ou via lien) et l'élève lui-même. */
export function PortalView({
  data,
  bulletinHref,
  receiptHref,
}: {
  data: PortalData;
  bulletinHref: (periodKey: string) => string;
  receiptHref: (paymentId: string) => string;
}) {
  const { student } = data;
  if (!data.year) {
    return (
      <div className={box}>
        <h1 className="text-xl font-bold">{fullName(student)}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Aucune année scolaire active pour le moment.</p>
      </div>
    );
  }
  const d = data as Ready;
  const labels = { term: student.school.termLabel, sequence: student.school.sequenceLabel };
  const { balance } = d.finance;

  return (
    <div className="space-y-6">
      <header className={`${box} flex flex-col gap-4 sm:flex-row sm:items-center`}>
        {student.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={student.photoUrl} alt="" className="h-24 w-20 rounded-lg border border-border object-cover" />
        ) : null}
        <div>
          <h1 className="font-display text-2xl font-bold">{fullName(student)}</h1>
          <p className="text-sm text-muted-foreground">
            {student.school.name} · {d.enrollment ? d.enrollment.division.name : "non inscrit(e) cette année"} · {d.year.name}
          </p>
          <p className="text-sm text-muted-foreground">
            Matricule {student.matricule}
            {d.enrollment?.division.headTeacher ? ` · Professeur principal : ${d.enrollment.division.headTeacher.name}` : ""}
          </p>
        </div>
      </header>

      <section className={box} aria-labelledby="res">
        <h2 id="res" className={h2}>
          Résultats
        </h2>
        {d.summaries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune note pour le moment.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {d.summaries.map((s) => (
              <div key={s.key} className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{periodLabel(s.period, labels)}</p>
                <p className="text-xl font-bold text-primary">{formatAverage(s.average)}</p>
                <p className="text-xs">
                  Rang {s.rank} / {s.effectif}
                </p>
                <Link href={bulletinHref(s.key)} className="mt-1 inline-block text-xs text-primary underline">
                  Bulletin
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {d.subjects.length > 0 && (
        <section className={box} aria-labelledby="notes">
          <h2 id="notes" className={h2}>
            Notes par matière
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr>
                  <th className={th}>Matière</th>
                  <th className={th}>Coef.</th>
                  {d.sequences.map((s) => (
                    <th key={s.id} className={th}>
                      S{s.number}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.subjects.map((sub) => (
                  <tr key={sub.subjectId}>
                    <td className={td}>
                      {sub.name}
                      {sub.teacher && <span className="block text-xs text-muted-foreground">{sub.teacher}</span>}
                    </td>
                    <td className={td}>{sub.coefficient}</td>
                    {d.sequences.map((s) => (
                      <td key={s.id} className={`${td} tabular-nums`}>
                        {formatMark(d.markGrid.get(`${sub.subjectId}|${s.number}`) ?? null) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={box} aria-labelledby="abs">
          <h2 id="abs" className={h2}>
            Absences et retards
          </h2>
          <p className="mb-2 text-sm">
            Non justifiées : <strong>{formatAverage(d.attendanceSummary.unjustifiedHours)} h</strong> · Justifiées :{" "}
            {formatAverage(d.attendanceSummary.justifiedHours)} h · Retards : {d.attendanceSummary.lateCount}
          </p>
          {d.attendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune absence.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {d.attendance.slice(0, 15).map((a) => (
                <li key={a.id}>
                  {formatDateFr(a.date)} ({a.session}) : {ATTENDANCE_LABEL[a.status]}, {formatAverage(a.hours)} h
                  {a.justified ? " — justifiée" : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={box} aria-labelledby="disc">
          <h2 id="disc" className={h2}>
            Discipline
          </h2>
          {d.discipline.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune sanction.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {d.discipline.map((r) => (
                <li key={r.id}>
                  <strong>{DISCIPLINE_LABEL[r.type]}</strong> le {formatDateFr(r.date)} : {r.reason}
                  {r.type === "EXCLUSION_TEMPORAIRE" && r.startDate ? ` (du ${formatDateFr(r.startDate)} au ${formatDateFr(r.endDate)})` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={box} aria-labelledby="frais">
        <h2 id="frais" className={h2}>
          Frais de scolarité
        </h2>
        <div className="mb-3 grid grid-cols-3 gap-3 text-sm">
          <p>
            Total dû
            <br />
            <strong>{formatXAF(balance.totalDue)}</strong>
          </p>
          <p>
            Payé
            <br />
            <strong className="text-secondary">{formatXAF(balance.totalPaid)}</strong>
          </p>
          <p>
            Reste à payer
            <br />
            <strong className={balance.balance > 0 ? "text-destructive" : ""}>{formatXAF(balance.balance)}</strong>
          </p>
        </div>
        {balance.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr>
                  <th className={th}>Rubrique</th>
                  <th className={th}>Échéance</th>
                  <th className={th}>Montant</th>
                  <th className={th}>Reste</th>
                </tr>
              </thead>
              <tbody>
                {balance.items.map((i) => (
                  <tr key={i.id}>
                    <td className={td}>{i.label}</td>
                    <td className={td}>{formatDateFr(i.dueDate)}</td>
                    <td className={td}>{formatXAF(i.due)}</td>
                    <td className={td}>{formatXAF(i.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {d.finance.payments.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 text-sm font-semibold">Reçus</h3>
            <ul className="space-y-1 text-sm">
              {[...d.finance.payments].reverse().map((p) => (
                <li key={p.id}>
                  <Link href={receiptHref(p.id)} className="font-mono text-primary underline">
                    {p.receiptNumber}
                  </Link>{" "}
                  — {formatDateFr(p.paidAt)} — {formatXAF(p.amount)} ({PAYMENT_METHOD_LABEL[p.method]})
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {d.timetable.length > 0 && (
        <section className={box} aria-labelledby="edt">
          <h2 id="edt" className={h2}>
            Emploi du temps
          </h2>
          <TimetableGrid
            compact
            slots={d.timetable.map((s) => ({
              id: s.id,
              dayOfWeek: s.dayOfWeek,
              startTime: s.startTime,
              endTime: s.endTime,
              title: s.divisionSubject?.subject.name ?? s.label ?? "",
              subtitle: s.room ?? undefined,
            }))}
          />
        </section>
      )}

      <section className={box} aria-labelledby="ann">
        <h2 id="ann" className={h2}>
          Annonces de l&apos;établissement
        </h2>
        {d.announcements.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune annonce.</p>
        ) : (
          <ul className="space-y-3">
            {d.announcements.map((a) => (
              <li key={a.id} className="border-l-2 border-primary pl-3">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateFr(a.createdAt)} · {a.authorName}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
