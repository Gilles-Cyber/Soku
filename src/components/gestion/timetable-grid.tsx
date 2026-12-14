import { DAYS } from "@/lib/school/timetable";

export type GridSlot = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
};

/** Grille hebdomadaire : lignes = créneaux horaires, colonnes = jours (lundi → samedi si utilisé). */
export function TimetableGrid({ slots, compact = false }: { slots: GridSlot[]; compact?: boolean }) {
  if (slots.length === 0) return <p className="text-sm text-muted-foreground">Aucun cours planifié.</p>;
  const days = slots.some((s) => s.dayOfWeek === 6) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
  const ranges = [...new Set(slots.map((s) => `${s.startTime}-${s.endTime}`))].sort();
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card print:overflow-visible print:rounded-none print:border-black">
      <table className="w-full min-w-[44rem] border-collapse text-xs print:min-w-0">
        <thead>
          <tr>
            <th className="border border-border bg-muted/60 px-2 py-1.5 text-left print:border-black">Horaire</th>
            {days.map((d) => (
              <th key={d} className="border border-border bg-muted/60 px-2 py-1.5 print:border-black">
                {DAYS[d - 1]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ranges.map((r) => {
            const [start, end] = r.split("-");
            return (
              <tr key={r}>
                <th scope="row" className="whitespace-nowrap border border-border px-2 py-1 text-left font-medium print:border-black">
                  {start} – {end}
                </th>
                {days.map((d) => {
                  const here = slots.filter((s) => s.dayOfWeek === d && s.startTime === start && s.endTime === end);
                  return (
                    <td key={d} className={`border border-border px-2 align-top print:border-black ${compact ? "py-0.5" : "py-1"}`}>
                      {here.map((s) => (
                        <div key={s.id}>
                          <p className="font-semibold">{s.title}</p>
                          {s.subtitle && <p className="text-muted-foreground print:text-black">{s.subtitle}</p>}
                          {s.action}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
